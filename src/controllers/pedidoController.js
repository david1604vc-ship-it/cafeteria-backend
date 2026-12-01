// =====================================================================
//  controllers/pedidoController.js — Todo lo relacionado con pedidos
//  Cafetería 2 ITLC
// ---------------------------------------------------------------------
//  Un "controlador" es la función que atiende una ruta: lee lo que mandó
//  el frontend (req), consulta/modifica la base de datos y responde (res).
//
//  CICLO DE VIDA DE UN PEDIDO
//
//     cliente (app) ─┐
//                    ├─► pendiente ──► preparando ──► listo ──► entregado
//     cajero (caja) ─┘      (cocina)       (cocina)     (cajero)
//
//     En cualquier momento antes de "entregado" el cajero puede → cancelado
//
//  Y EL PAGO (tabla "pagos") va por separado:
//     pendiente ──► pagado        (lo marca el cajero al cobrar)
//               └─► cancelado     (si el pedido se cancela sin cobrar)
//     pagado    ──► reembolso     (si se cancela un pedido ya cobrado)
// =====================================================================

const pool = require('../db')
const { rolDe } = require('../middleware/auth')

// ── Valores permitidos ────────────────────────────────────────────────
const ESTADOS_PEDIDO = ['pendiente', 'preparando', 'listo', 'entregado', 'cancelado']
const ESTADOS_ACTIVOS = ['pendiente', 'preparando', 'listo']   // aún no terminan
const METODOS_PAGO   = ['efectivo', 'tarjeta', 'qr']
const MAX_CANTIDAD   = 50       // piezas máximas de un mismo producto por pedido
const MAX_NOTA       = 255      // caracteres de la nota para cocina
const MAX_NOMBRE     = 100

// ¿Qué cambios de estado puede hacer cada rol?
//   TRANSICIONES[rol][estadoActual] = [estados a los que puede pasar]
// El administrador puede hacer cualquier cambio (se revisa aparte).
const TRANSICIONES = {
  cocina: {
    pendiente:  ['preparando'],
    preparando: ['listo'],
  },
  cajero: {
    pendiente:  ['cancelado'],
    preparando: ['cancelado'],
    listo:      ['entregado', 'cancelado'],
  },
}

// ── Funciones puras (sin base de datos; se prueban en test/) ──────────

const esEnteroPositivo = (v) => Number.isInteger(v) && v > 0

// Folio legible a partir del id: 7 → "#0007", 12345 → "#12345"
const crearFolio = (id_pedido) => '#' + String(id_pedido).padStart(4, '0')

// ¿El rol puede pasar el pedido de "actual" a "nuevo"?
const puedeCambiarEstado = (rol, actual, nuevo) => {
  if (!ESTADOS_PEDIDO.includes(nuevo) || actual === nuevo) return false
  if (rol === 'administrador') return true
  return Boolean(TRANSICIONES[rol]?.[actual]?.includes(nuevo))
}

// Revisa la lista de productos que manda el frontend:
//   [{ id_producto: 1, cantidad: 2 }, { id_producto: 1, cantidad: 1 }]
// - rechaza ids o cantidades inválidas (negativas, decimales, texto)
// - junta productos repetidos → [{ id_producto: 1, cantidad: 3 }]
// Devuelve { error: 'mensaje' } o { items: [...] }
const normalizarProductos = (productos) => {
  if (!Array.isArray(productos) || productos.length === 0) {
    return { error: 'El pedido debe tener al menos un producto' }
  }
  const porId = new Map()
  for (const p of productos) {
    const id = Number(p?.id_producto)
    const cantidad = Number(p?.cantidad)
    if (!esEnteroPositivo(id)) return { error: 'Producto inválido en el pedido' }
    if (!esEnteroPositivo(cantidad)) return { error: 'La cantidad debe ser un número entero mayor a 0' }
    porId.set(id, (porId.get(id) || 0) + cantidad)
  }
  for (const cantidad of porId.values()) {
    if (cantidad > MAX_CANTIDAD) {
      return { error: `Máximo ${MAX_CANTIDAD} piezas por producto` }
    }
  }
  return { items: [...porId].map(([id_producto, cantidad]) => ({ id_producto, cantidad })) }
}

// Valida nota y nombre opcionales. Devuelve un mensaje de error o null.
const validarTextoOpcional = (valor, max, campo) => {
  if (valor == null || valor === '') return null
  if (typeof valor !== 'string' || valor.length > max) {
    return `${campo} debe tener máximo ${max} caracteres`
  }
  return null
}

const redondear = (n) => Math.round(n * 100) / 100

// ── Ayudantes que sí usan la base de datos ────────────────────────────

// Crea el pedido completo (pedido + detalle + pago) dentro de una
// TRANSACCIÓN: o se guarda todo, o no se guarda nada. Así nunca queda
// un pedido sin productos o sin registro de pago si algo falla a medias.
//
// Devuelve { error, status } o { id_pedido, folio, total }
const insertarPedido = async ({ id_usuario, items, nota, metodo_pago, origen, nombre_cliente, cobro }) => {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()

    // 1) Precios REALES desde la BD. Nunca se usa el precio que manda el
    //    navegador: alguien podría modificarlo y pagar $1 por todo.
    const ids = items.map(it => it.id_producto)
    const [rows] = await conn.query(
      'SELECT id_producto, precio FROM productos WHERE id_producto IN (?) AND disponible = 1',
      [ids]
    )
    const precios = new Map(rows.map(r => [r.id_producto, Number(r.precio)]))
    const faltantes = ids.filter(id => !precios.has(id))
    if (faltantes.length > 0) {
      await conn.rollback()
      return {
        status: 409,
        error: 'Uno o más productos ya no están disponibles. Actualiza el carrito e inténtalo de nuevo.',
        productos_no_disponibles: faltantes,
      }
    }

    const detalle = items.map(it => {
      const precio = precios.get(it.id_producto)
      return { ...it, precio, subtotal: redondear(precio * it.cantidad) }
    })
    const total = redondear(detalle.reduce((a, d) => a + d.subtotal, 0))

    // Si se cobra en el momento (venta de mostrador), el efectivo recibido
    // debe alcanzar para el total
    if (cobro && metodo_pago === 'efectivo' && cobro.monto_recibido != null && cobro.monto_recibido < total) {
      await conn.rollback()
      return { status: 400, error: `El efectivo recibido ($${cobro.monto_recibido}) es menor al total ($${total})` }
    }

    // 2) El pedido. El folio sale del id, así que primero insertamos con
    //    folio vacío, obtenemos el id y luego lo actualizamos.
    const [pedido] = await conn.query(
      `INSERT INTO pedidos (folio, id_usuario, total, nota, origen, nombre_cliente)
       VALUES ('', ?, ?, ?, ?, ?)`,
      [id_usuario, total, nota?.trim() || null, origen, nombre_cliente?.trim() || null]
    )
    const id_pedido = pedido.insertId
    const folio = crearFolio(id_pedido)
    await conn.query('UPDATE pedidos SET folio = ? WHERE id_pedido = ?', [folio, id_pedido])

    // 3) Los productos del pedido (con el precio de ese momento, por si
    //    después cambia el precio del producto)
    for (const d of detalle) {
      await conn.query(
        `INSERT INTO pedido_detalle (id_pedido, id_producto, cantidad, precio_unitario, subtotal)
         VALUES (?,?,?,?,?)`,
        [id_pedido, d.id_producto, d.cantidad, d.precio, d.subtotal]
      )
    }

    // 4) El registro de pago: "pendiente" hasta que el cajero cobra,
    //    o "pagado" de una vez si el cajero cobró en el mostrador
    if (cobro) {
      await conn.query(
        `INSERT INTO pagos (id_pedido, estado, metodo, monto, monto_recibido, cobrado_por, cobrado_en)
         VALUES (?, 'pagado', ?, ?, ?, ?, NOW())`,
        [id_pedido, metodo_pago, total, cobro.monto_recibido ?? total, cobro.cobrado_por]
      )
    } else {
      await conn.query(
        `INSERT INTO pagos (id_pedido, estado, metodo, monto) VALUES (?, 'pendiente', ?, ?)`,
        [id_pedido, metodo_pago, total]
      )
    }

    await conn.commit()
    return { id_pedido, folio, total }
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()   // regresa la conexión al "pool" para que otro la use
  }
}

// Agrega a cada pedido su lista de productos, con UNA sola consulta
// (antes se hacía una consulta por cada pedido: muy lento con muchos).
const adjuntarDetalle = async (pedidos, conImagen = false) => {
  if (pedidos.length === 0) return pedidos
  const [detalle] = await pool.query(
    `SELECT pd.*, pr.nombre${conImagen ? ', pr.imagen_url, pr.subcategoria, c.nombre AS categoria' : ''}
     FROM pedido_detalle pd
     JOIN productos pr ON pd.id_producto = pr.id_producto
     ${conImagen ? 'JOIN categorias c ON c.id_categoria = pr.id_categoria' : ''}
     WHERE pd.id_pedido IN (?)
     ORDER BY pd.id_detalle`,
    [pedidos.map(p => p.id_pedido)]
  )
  const porPedido = new Map()
  for (const d of detalle) {
    if (!porPedido.has(d.id_pedido)) porPedido.set(d.id_pedido, [])
    porPedido.get(d.id_pedido).push(d)
  }
  return pedidos.map(p => ({ ...p, productos: porPedido.get(p.id_pedido) || [] }))
}

// Consulta base para las pantallas de personal: pedido + cliente + pago.
// "cliente" es el nombre a mostrar: el nombre que escribió el cajero en
// ventas de mostrador, o el nombre del usuario que pidió desde la app.
const SELECT_PEDIDO_PERSONAL = `
  SELECT p.id_pedido, p.folio, p.total, p.nota, p.estado, p.origen,
         p.creado_en, p.actualizado_en,
         COALESCE(p.nombre_cliente, CONCAT(u.nombre, ' ', u.apellido)) AS cliente,
         IF(p.origen = 'app', u.telefono, NULL) AS telefono,
         pg.estado AS estado_pago, pg.metodo AS metodo_pago,
         pg.monto_recibido, pg.cobrado_en
  FROM pedidos p
  JOIN usuarios u ON p.id_usuario = u.id_usuario
  LEFT JOIN pagos pg ON pg.id_pedido = p.id_pedido`

// =====================================================================
//  CLIENTE
// =====================================================================

// POST /api/pedidos — el cliente hace un pedido desde la app
const crearPedido = async (req, res) => {
  const { productos, nota, metodo_pago = 'efectivo' } = req.body

  const { error, items } = normalizarProductos(productos)
  if (error) return res.status(400).json({ mensaje: error })
  if (!METODOS_PAGO.includes(metodo_pago)) {
    return res.status(400).json({ mensaje: 'Método de pago inválido' })
  }
  const errNota = validarTextoOpcional(nota, MAX_NOTA, 'La nota')
  if (errNota) return res.status(400).json({ mensaje: errNota })

  try {
    const r = await insertarPedido({
      id_usuario: req.usuario.id_usuario,
      items, nota, metodo_pago,
      origen: 'app',
    })
    if (r.error) {
      return res.status(r.status).json({ mensaje: r.error, productos_no_disponibles: r.productos_no_disponibles })
    }
    res.status(201).json({ mensaje: 'Pedido creado', ...r })
  } catch (err) {
    console.error('Error al crear pedido:', err.message)
    res.status(500).json({ mensaje: 'Error al crear pedido' })
  }
}

// GET /api/pedidos/mis — los pedidos del cliente que inició sesión
const getMisPedidos = async (req, res) => {
  try {
    const [pedidos] = await pool.query(
      `SELECT p.*, pg.estado AS estado_pago, pg.metodo AS metodo_pago
       FROM pedidos p
       LEFT JOIN pagos pg ON p.id_pedido = pg.id_pedido
       WHERE p.id_usuario = ?
       ORDER BY p.creado_en DESC
       LIMIT 50`,
      [req.usuario.id_usuario]
    )
    res.json(await adjuntarDetalle(pedidos, true))
  } catch (err) {
    console.error('Error al obtener pedidos:', err.message)
    res.status(500).json({ mensaje: 'Error al obtener pedidos' })
  }
}

// =====================================================================
//  COCINA
// =====================================================================

// GET /api/pedidos/cocina — solo lo que la cocina tiene que preparar:
// pedidos "pendiente" (nuevos) y "preparando". Del más viejo al más nuevo,
// para que se preparen en orden de llegada. Sin precios ni pagos: a la
// cocina no le hacen falta.
const getPedidosCocina = async (req, res) => {
  try {
    const [pedidos] = await pool.query(
      `SELECT p.id_pedido, p.folio, p.nota, p.estado, p.origen, p.creado_en,
              COALESCE(p.nombre_cliente, u.nombre) AS cliente
       FROM pedidos p
       JOIN usuarios u ON p.id_usuario = u.id_usuario
       WHERE p.estado IN ('pendiente', 'preparando')
       ORDER BY p.creado_en ASC`
    )
    const conDetalle = await adjuntarDetalle(pedidos)
    // A la cocina solo le interesa qué y cuánto
    res.json(conDetalle.map(p => ({
      ...p,
      productos: p.productos.map(d => ({ id_producto: d.id_producto, nombre: d.nombre, cantidad: d.cantidad })),
    })))
  } catch (err) {
    console.error('Error al obtener pedidos de cocina:', err.message)
    res.status(500).json({ mensaje: 'Error al obtener pedidos' })
  }
}

// =====================================================================
//  CAJA
// =====================================================================

// GET /api/pedidos/caja?vista=activos|hoy
//   activos → pedidos sin terminar (pendiente, preparando, listo)
//   hoy     → todos los pedidos de hoy, incluidos entregados y cancelados
const getPedidosCaja = async (req, res) => {
  const vista = req.query.vista === 'hoy' ? 'hoy' : 'activos'
  const where = vista === 'hoy'
    ? 'WHERE DATE(p.creado_en) = CURDATE()'
    : `WHERE p.estado IN (${ESTADOS_ACTIVOS.map(() => '?').join(',')})`
  try {
    const [pedidos] = await pool.query(
      `${SELECT_PEDIDO_PERSONAL} ${where} ORDER BY p.creado_en ${vista === 'hoy' ? 'DESC' : 'ASC'}`,
      vista === 'hoy' ? [] : ESTADOS_ACTIVOS
    )
    res.json(await adjuntarDetalle(pedidos))
  } catch (err) {
    console.error('Error al obtener pedidos de caja:', err.message)
    res.status(500).json({ mensaje: 'Error al obtener pedidos' })
  }
}

// POST /api/pedidos/mostrador — el cajero captura un pedido de alguien
// que llegó a la caja sin usar la app.
//   body: { productos, nombre_cliente, nota, metodo_pago, cobrar_ahora, monto_recibido }
// El pedido queda a nombre del cajero (id_usuario) con origen 'mostrador'
// y el nombre del cliente en nombre_cliente para llamarlo.
const crearPedidoMostrador = async (req, res) => {
  const { productos, nombre_cliente, nota, metodo_pago = 'efectivo', cobrar_ahora = true, monto_recibido } = req.body

  const { error, items } = normalizarProductos(productos)
  if (error) return res.status(400).json({ mensaje: error })
  if (!METODOS_PAGO.includes(metodo_pago)) {
    return res.status(400).json({ mensaje: 'Método de pago inválido' })
  }
  const errTexto = validarTextoOpcional(nota, MAX_NOTA, 'La nota')
    || validarTextoOpcional(nombre_cliente, MAX_NOMBRE, 'El nombre del cliente')
  if (errTexto) return res.status(400).json({ mensaje: errTexto })

  let recibido = null
  if (monto_recibido != null && monto_recibido !== '') {
    recibido = Number(monto_recibido)
    if (!Number.isFinite(recibido) || recibido < 0) {
      return res.status(400).json({ mensaje: 'Monto recibido inválido' })
    }
  }

  try {
    const r = await insertarPedido({
      id_usuario: req.usuario.id_usuario,
      items, nota, metodo_pago, nombre_cliente,
      origen: 'mostrador',
      cobro: cobrar_ahora ? { monto_recibido: recibido, cobrado_por: req.usuario.id_usuario } : null,
    })
    if (r.error) {
      return res.status(r.status).json({ mensaje: r.error, productos_no_disponibles: r.productos_no_disponibles })
    }
    const cambio = cobrar_ahora && metodo_pago === 'efectivo' && recibido != null
      ? redondear(recibido - r.total) : 0
    res.status(201).json({ mensaje: 'Venta registrada', ...r, cambio })
  } catch (err) {
    console.error('Error en venta de mostrador:', err.message)
    res.status(500).json({ mensaje: 'Error al registrar la venta' })
  }
}

// PUT /api/pedidos/:id/cobrar — el cajero cobra un pedido
//   body: { metodo, monto_recibido }  (monto_recibido solo para efectivo)
const cobrarPedido = async (req, res) => {
  const { id } = req.params
  const { metodo, monto_recibido } = req.body

  if (!METODOS_PAGO.includes(metodo)) {
    return res.status(400).json({ mensaje: 'Método de pago inválido' })
  }

  try {
    const [[pedido]] = await pool.query(
      `SELECT p.total, p.estado, pg.estado AS estado_pago
       FROM pedidos p LEFT JOIN pagos pg ON pg.id_pedido = p.id_pedido
       WHERE p.id_pedido = ?`,
      [id]
    )
    if (!pedido) return res.status(404).json({ mensaje: 'Pedido no encontrado' })
    if (pedido.estado === 'cancelado') return res.status(400).json({ mensaje: 'El pedido está cancelado' })
    if (pedido.estado_pago === 'pagado') return res.status(400).json({ mensaje: 'Este pedido ya está cobrado' })

    const total = Number(pedido.total)
    let recibido = total
    if (metodo === 'efectivo' && monto_recibido != null && monto_recibido !== '') {
      recibido = Number(monto_recibido)
      if (!Number.isFinite(recibido) || recibido < total) {
        return res.status(400).json({ mensaje: `El efectivo recibido debe ser al menos $${total.toFixed(2)}` })
      }
    }

    // Pedidos viejos podrían no tener fila en "pagos": se crea si falta
    if (pedido.estado_pago == null) {
      await pool.query(
        `INSERT INTO pagos (id_pedido, estado, metodo, monto, monto_recibido, cobrado_por, cobrado_en)
         VALUES (?, 'pagado', ?, ?, ?, ?, NOW())`,
        [id, metodo, total, recibido, req.usuario.id_usuario]
      )
    } else {
      await pool.query(
        `UPDATE pagos SET estado = 'pagado', metodo = ?, monto_recibido = ?, cobrado_por = ?, cobrado_en = NOW()
         WHERE id_pedido = ?`,
        [metodo, recibido, req.usuario.id_usuario, id]
      )
    }
    res.json({ mensaje: 'Pago registrado', total, recibido, cambio: redondear(recibido - total) })
  } catch (err) {
    console.error('Error al cobrar:', err.message)
    res.status(500).json({ mensaje: 'Error al registrar el pago' })
  }
}

// GET /api/pedidos/caja/corte — "corte de caja" del día:
// cuánto se cobró por cada método, cuánto falta por cobrar, etc.
const getCorteCaja = async (req, res) => {
  try {
    const [porMetodo] = await pool.query(
      `SELECT metodo, COUNT(*) AS pedidos, COALESCE(SUM(monto), 0) AS total
       FROM pagos
       WHERE estado = 'pagado' AND DATE(cobrado_en) = CURDATE()
       GROUP BY metodo`
    )
    const [[pendiente]] = await pool.query(
      `SELECT COUNT(*) AS pedidos, COALESCE(SUM(pg.monto), 0) AS total
       FROM pagos pg JOIN pedidos p ON p.id_pedido = pg.id_pedido
       WHERE pg.estado = 'pendiente' AND p.estado <> 'cancelado'`
    )
    const [[resumen]] = await pool.query(
      `SELECT COUNT(*) AS pedidos,
              SUM(estado = 'entregado') AS entregados,
              SUM(estado = 'cancelado') AS cancelados,
              SUM(origen = 'app')       AS desde_app,
              SUM(origen = 'mostrador') AS en_mostrador
       FROM pedidos WHERE DATE(creado_en) = CURDATE()`
    )
    const metodos = Object.fromEntries(METODOS_PAGO.map(m => [m, { pedidos: 0, total: 0 }]))
    for (const r of porMetodo) {
      metodos[r.metodo] = { pedidos: Number(r.pedidos), total: Number(r.total) }
    }
    res.json({
      cobrado: {
        total: redondear(Object.values(metodos).reduce((a, m) => a + m.total, 0)),
        por_metodo: metodos,
      },
      por_cobrar: { pedidos: Number(pendiente.pedidos), total: Number(pendiente.total) },
      pedidos_hoy: {
        total:        Number(resumen.pedidos || 0),
        entregados:   Number(resumen.entregados || 0),
        cancelados:   Number(resumen.cancelados || 0),
        desde_app:    Number(resumen.desde_app || 0),
        en_mostrador: Number(resumen.en_mostrador || 0),
      },
    })
  } catch (err) {
    console.error('Error en corte de caja:', err.message)
    res.status(500).json({ mensaje: 'Error al obtener el corte de caja' })
  }
}

// =====================================================================
//  CAMBIO DE ESTADO (cocina, cajero y administrador)
// =====================================================================

// PUT /api/pedidos/:id/estado — body: { estado }
// Cada rol solo puede hacer ciertos cambios (ver TRANSICIONES arriba).
const actualizarEstado = async (req, res) => {
  const { id } = req.params
  const { estado } = req.body
  const rol = rolDe(req.usuario)

  if (!ESTADOS_PEDIDO.includes(estado)) {
    return res.status(400).json({ mensaje: `Estado inválido. Usa: ${ESTADOS_PEDIDO.join(', ')}` })
  }

  try {
    const [[pedido]] = await pool.query(
      `SELECT p.estado, pg.estado AS estado_pago
       FROM pedidos p LEFT JOIN pagos pg ON pg.id_pedido = p.id_pedido
       WHERE p.id_pedido = ?`,
      [id]
    )
    if (!pedido) return res.status(404).json({ mensaje: 'Pedido no encontrado' })

    if (!puedeCambiarEstado(rol, pedido.estado, estado)) {
      return res.status(409).json({
        mensaje: `No se puede pasar de "${pedido.estado}" a "${estado}"`,
        estado_actual: pedido.estado,
      })
    }

    // El cajero no entrega sin cobrar
    if (estado === 'entregado' && rol === 'cajero' && pedido.estado_pago !== 'pagado') {
      return res.status(409).json({ mensaje: 'Cobra el pedido antes de entregarlo' })
    }

    // Condición "AND estado = ?" → si dos personas tocan el mismo pedido a
    // la vez, solo el primer cambio cuenta y el segundo recibe un aviso.
    const [result] = await pool.query(
      'UPDATE pedidos SET estado = ? WHERE id_pedido = ? AND estado = ?',
      [estado, id, pedido.estado]
    )
    if (result.affectedRows === 0) {
      return res.status(409).json({ mensaje: 'El pedido cambió mientras tanto; actualiza la pantalla' })
    }

    // Si se cancela, el pago también: si ya se había cobrado hay que devolver el dinero
    if (estado === 'cancelado') {
      await pool.query(
        `UPDATE pagos SET estado = IF(estado = 'pagado', 'reembolso', 'cancelado') WHERE id_pedido = ?`,
        [id]
      )
    }

    const aviso = estado === 'cancelado' && pedido.estado_pago === 'pagado'
      ? ' Este pedido ya estaba cobrado: devuelve el dinero al cliente.' : ''
    res.json({ mensaje: `Pedido ${estado}.${aviso}`, estado })
  } catch (err) {
    console.error('Error al actualizar estado:', err.message)
    res.status(500).json({ mensaje: 'Error al actualizar estado' })
  }
}

// =====================================================================
//  ADMINISTRADOR
// =====================================================================

// GET /api/pedidos/todos — historial completo (panel de administrador)
const getTodosPedidos = async (req, res) => {
  try {
    const [pedidos] = await pool.query(
      `SELECT p.*, u.nombre, u.apellido, u.telefono,
              pg.metodo AS metodo_pago, pg.estado AS estado_pago
       FROM pedidos p
       JOIN usuarios u ON p.id_usuario = u.id_usuario
       LEFT JOIN pagos pg ON p.id_pedido = pg.id_pedido
       ORDER BY p.creado_en DESC`
    )
    res.json(await adjuntarDetalle(pedidos))
  } catch (err) {
    console.error('Error al obtener pedidos:', err.message)
    res.status(500).json({ mensaje: 'Error al obtener pedidos' })
  }
}

// GET /api/pedidos/stats/hoy — números del día para el panel
// (los pedidos cancelados no cuentan como venta)
const getStatsHoy = async (req, res) => {
  try {
    const [[ventas]] = await pool.query(
      `SELECT COALESCE(SUM(total), 0) AS ventas_dia, COUNT(*) AS pedidos_dia
       FROM pedidos
       WHERE DATE(creado_en) = CURDATE() AND estado <> 'cancelado'`
    )
    const [[vendidos]] = await pool.query(
      `SELECT COALESCE(SUM(pd.cantidad), 0) AS productos_vendidos
       FROM pedido_detalle pd
       JOIN pedidos p ON pd.id_pedido = p.id_pedido
       WHERE DATE(p.creado_en) = CURDATE() AND p.estado <> 'cancelado'`
    )
    res.json({
      ventas_dia: Number(ventas.ventas_dia),
      pedidos_dia: Number(ventas.pedidos_dia),
      productos_vendidos: Number(vendidos.productos_vendidos),
    })
  } catch (err) {
    console.error('Error al obtener estadísticas:', err.message)
    res.status(500).json({ mensaje: 'Error al obtener estadísticas' })
  }
}

module.exports = {
  // cliente
  crearPedido, getMisPedidos,
  // cocina
  getPedidosCocina,
  // caja
  getPedidosCaja, crearPedidoMostrador, cobrarPedido, getCorteCaja,
  // compartido
  actualizarEstado,
  // administrador
  getTodosPedidos, getStatsHoy,
  // funciones puras y constantes (para pruebas)
  normalizarProductos, crearFolio, puedeCambiarEstado,
  ESTADOS_PEDIDO, METODOS_PAGO, TRANSICIONES,
}
