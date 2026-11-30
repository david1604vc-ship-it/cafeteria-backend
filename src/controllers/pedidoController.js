const pool = require('../db')

// Valores permitidos (deben coincidir con los que usa el frontend)
const ESTADOS_PEDIDO = ['pendiente', 'preparando', 'listo', 'entregado', 'cancelado']
const METODOS_PAGO   = ['efectivo', 'tarjeta', 'qr']
const MAX_CANTIDAD   = 50
const MAX_NOTA       = 255

const esEnteroPositivo = (v) => Number.isInteger(v) && v > 0

// #0001, #0002 … #12345 (crece sin límite)
const crearFolio = (id_pedido) => '#' + String(id_pedido).padStart(4, '0')

// Valida la lista de productos y junta repetidos: [{id_producto, cantidad}]
// Devuelve { error } o { items }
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

// CREAR PEDIDO
const crearPedido = async (req, res) => {
  const { productos, nota, metodo_pago = 'efectivo' } = req.body
  const id_usuario = req.usuario.id_usuario

  const { error, items } = normalizarProductos(productos)
  if (error) return res.status(400).json({ mensaje: error })

  if (!METODOS_PAGO.includes(metodo_pago)) {
    return res.status(400).json({ mensaje: 'Método de pago inválido' })
  }
  if (nota != null && (typeof nota !== 'string' || nota.length > MAX_NOTA)) {
    return res.status(400).json({ mensaje: `La nota debe tener máximo ${MAX_NOTA} caracteres` })
  }

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()

    // Precios reales desde la BD (nunca se confía en el precio que manda el cliente)
    const ids = items.map(it => it.id_producto)
    const [rows] = await conn.query(
      'SELECT id_producto, nombre, precio FROM productos WHERE id_producto IN (?) AND disponible = 1',
      [ids]
    )
    const precios = new Map(rows.map(r => [r.id_producto, Number(r.precio)]))
    const faltantes = ids.filter(id => !precios.has(id))
    if (faltantes.length > 0) {
      await conn.rollback()
      return res.status(409).json({
        mensaje: 'Uno o más productos de tu carrito ya no están disponibles. Actualiza tu carrito e inténtalo de nuevo.',
        productos_no_disponibles: faltantes,
      })
    }

    const detalle = items.map(it => {
      const precio = precios.get(it.id_producto)
      return { ...it, precio, subtotal: Math.round(precio * it.cantidad * 100) / 100 }
    })
    const total = Math.round(detalle.reduce((a, d) => a + d.subtotal, 0) * 100) / 100

    const [pedido] = await conn.query(
      "INSERT INTO pedidos (folio, id_usuario, total, nota) VALUES ('', ?, ?, ?)",
      [id_usuario, total, nota?.trim() || null]
    )
    const id_pedido = pedido.insertId

    // El folio sale del id: es único y nunca se repite (antes era aleatorio)
    const folio = crearFolio(id_pedido)
    await conn.query('UPDATE pedidos SET folio = ? WHERE id_pedido = ?', [folio, id_pedido])

    for (const d of detalle) {
      await conn.query(
        'INSERT INTO pedido_detalle (id_pedido, id_producto, cantidad, precio_unitario, subtotal) VALUES (?,?,?,?,?)',
        [id_pedido, d.id_producto, d.cantidad, d.precio, d.subtotal]
      )
    }

    // Registrar el método de pago elegido (registro inicial del pago)
    await conn.query(
      'INSERT INTO pagos (id_pedido, estado, metodo, monto) VALUES (?,?,?,?)',
      [id_pedido, metodo_pago === 'efectivo' ? 'pendiente' : 'procesando', metodo_pago, total]
    )

    await conn.commit()
    res.status(201).json({ mensaje: 'Pedido creado', id_pedido, folio, total })
  } catch (err) {
    await conn.rollback()
    console.error('Error al crear pedido:', err.message)
    res.status(500).json({ mensaje: 'Error al crear pedido' })
  } finally {
    conn.release()
  }
}

// Carga el detalle de TODOS los pedidos en una sola consulta (antes: 1 por pedido)
const adjuntarDetalle = async (pedidos, conImagen = false) => {
  if (pedidos.length === 0) return pedidos
  const [detalle] = await pool.query(
    `SELECT pd.*, pr.nombre${conImagen ? ', pr.imagen_url' : ''}
     FROM pedido_detalle pd
     JOIN productos pr ON pd.id_producto = pr.id_producto
     WHERE pd.id_pedido IN (?)`,
    [pedidos.map(p => p.id_pedido)]
  )
  const porPedido = new Map()
  for (const d of detalle) {
    if (!porPedido.has(d.id_pedido)) porPedido.set(d.id_pedido, [])
    porPedido.get(d.id_pedido).push(d)
  }
  return pedidos.map(p => ({ ...p, productos: porPedido.get(p.id_pedido) || [] }))
}

// OBTENER PEDIDOS DEL USUARIO
const getMisPedidos = async (req, res) => {
  const id_usuario = req.usuario.id_usuario

  try {
    const [pedidos] = await pool.query(
      `SELECT p.*, pg.estado as estado_pago, pg.metodo as metodo_pago
       FROM pedidos p
       LEFT JOIN pagos pg ON p.id_pedido = pg.id_pedido
       WHERE p.id_usuario = ?
       ORDER BY p.creado_en DESC`,
      [id_usuario]
    )

    res.json(await adjuntarDetalle(pedidos, true))
  } catch (err) {
    console.error('Error al obtener pedidos', err.message)
    res.status(500).json({ mensaje: 'Error al obtener pedidos' })
  }
}

// OBTENER TODOS LOS PEDIDOS CON DETALLE (solo admin)
const getTodosPedidos = async (req, res) => {
  try {
    const [pedidos] = await pool.query(
      `SELECT p.*, u.nombre, u.apellido, u.telefono, pg.metodo as metodo_pago, pg.estado as estado_pago
       FROM pedidos p
       JOIN usuarios u ON p.id_usuario = u.id_usuario
       LEFT JOIN pagos pg ON p.id_pedido = pg.id_pedido
       ORDER BY p.creado_en DESC`
    )

    res.json(await adjuntarDetalle(pedidos))
  } catch (err) {
    console.error('Error al obtener pedidos', err.message)
    res.status(500).json({ mensaje: 'Error al obtener pedidos' })
  }
}

// ACTUALIZAR ESTADO DEL PEDIDO (solo admin)
const actualizarEstado = async (req, res) => {
  const { id } = req.params
  const { estado } = req.body

  if (!ESTADOS_PEDIDO.includes(estado)) {
    return res.status(400).json({ mensaje: `Estado inválido. Usa: ${ESTADOS_PEDIDO.join(', ')}` })
  }

  try {
    const [result] = await pool.query('UPDATE pedidos SET estado = ? WHERE id_pedido = ?', [estado, id])
    if (result.affectedRows === 0) {
      return res.status(404).json({ mensaje: 'Pedido no encontrado' })
    }
    res.json({ mensaje: 'Estado actualizado' })
  } catch (err) {
    console.error('Error al actualizar estado', err.message)
    res.status(500).json({ mensaje: 'Error al actualizar estado' })
  }
}

// ESTADÍSTICAS DEL DÍA (solo admin) — dashboard
const getStatsHoy = async (req, res) => {
  try {
    const [ventas] = await pool.query(
      `SELECT COALESCE(SUM(total),0) AS ventas_dia, COUNT(*) AS pedidos_dia
       FROM pedidos
       WHERE DATE(creado_en) = CURDATE()`
    )
    const [productosVendidos] = await pool.query(
      `SELECT COALESCE(SUM(pd.cantidad),0) AS productos_vendidos
       FROM pedido_detalle pd
       JOIN pedidos p ON pd.id_pedido = p.id_pedido
       WHERE DATE(p.creado_en) = CURDATE()`
    )
    res.json({
      ventas_dia: Number(ventas[0].ventas_dia),
      pedidos_dia: ventas[0].pedidos_dia,
      productos_vendidos: productosVendidos[0].productos_vendidos,
    })
  } catch (err) {
    console.error('Error al obtener estadísticas', err.message)
    res.status(500).json({ mensaje: 'Error al obtener estadísticas' })
  }
}

module.exports = {
  crearPedido, getMisPedidos, getTodosPedidos, actualizarEstado, getStatsHoy,
  // Funciones puras exportadas para pruebas
  normalizarProductos, crearFolio, ESTADOS_PEDIDO, METODOS_PAGO,
}
