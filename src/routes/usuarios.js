// =====================================================================
//  routes/usuarios.js — Administración de usuarios (solo administrador)
//  Cafetería 2 ITLC
// ---------------------------------------------------------------------
//  Rutas (todas empiezan con /api/usuarios):
//    GET    /               lista de usuarios con su rol
//    POST   /               crear usuario (cliente, cocina, cajero o admin)
//    PUT    /:id/rol        cambiar el rol de un usuario
//    PUT    /:id/estado     activar / desactivar
//    PUT    /:id/desbloquear  quitar el bloqueo por intentos fallidos
//    DELETE /:id            eliminar (solo si no tiene pedidos)
//
//  Los clientes se registran solos desde el login. El personal (cocina y
//  cajero) lo crea el administrador desde su panel con estas rutas.
// =====================================================================

const router = require('express').Router()
const bcrypt = require('bcryptjs')
const { body, validationResult } = require('express-validator')
const { verificarToken, soloAdmin, ROLES, NOMBRE_ROL } = require('../middleware/auth')
const pool = require('../db')

// Todas las rutas de este archivo: sesión iniciada + rol administrador
router.use(verificarToken, soloAdmin)

const ROLES_VALIDOS = Object.values(ROLES)   // [1, 2, 3, 4]

// Da forma a cada fila para el frontend (nunca se manda la contraseña)
const formatearUsuario = (u) => ({
  id_usuario:        u.id_usuario,
  nombre:            u.nombre,
  apellido:          u.apellido,
  telefono:          u.telefono,
  id_rol:            u.id_rol,
  rol:               NOMBRE_ROL[u.id_rol] || 'desconocido',
  activo:            u.activo,
  intentos_fallidos: u.intentos_fallidos,
  bloqueado:         u.intentos_fallidos >= 5,
  creado_en:         u.creado_en,
})

// Ayudante: si express-validator encontró errores, responde el primero
const responderErrores = (req, res) => {
  const errores = validationResult(req)
  if (errores.isEmpty()) return false
  res.status(400).json({ mensaje: errores.array()[0].msg })
  return true
}

// ── Listar ────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id_usuario, nombre, apellido, telefono, id_rol, activo, intentos_fallidos, creado_en
       FROM usuarios ORDER BY id_rol ASC, nombre ASC`
    )
    res.json(rows.map(formatearUsuario))
  } catch (err) {
    console.error('Error al obtener usuarios:', err.message)
    res.status(500).json({ mensaje: 'Error en el servidor' })
  }
})

// ── Crear (personal o clientes) ───────────────────────────────────────
const validarNuevoUsuario = [
  body('nombre').trim().isLength({ min: 2, max: 50 }).withMessage('El nombre debe tener entre 2 y 50 caracteres'),
  body('apellido').trim().isLength({ min: 2, max: 50 }).withMessage('El apellido debe tener entre 2 y 50 caracteres'),
  body('telefono').trim().matches(/^[0-9]{10}$/).withMessage('El teléfono debe tener exactamente 10 dígitos'),
  body('contrasena')
    .isLength({ min: 8 }).withMessage('La contraseña debe tener mínimo 8 caracteres')
    .matches(/^(?=.*[a-zA-Z])(?=.*[0-9])/).withMessage('La contraseña debe tener letras y números'),
  body('id_rol').toInt().isIn(ROLES_VALIDOS).withMessage('Rol inválido'),
]

router.post('/', validarNuevoUsuario, async (req, res) => {
  if (responderErrores(req, res)) return
  const { nombre, apellido, telefono, contrasena, id_rol } = req.body
  try {
    const [existe] = await pool.query('SELECT id_usuario FROM usuarios WHERE telefono = ?', [telefono])
    if (existe.length > 0) {
      return res.status(409).json({ mensaje: 'Ese teléfono ya está registrado' })
    }
    // La contraseña NUNCA se guarda tal cual: se guarda su "hash" bcrypt.
    // Ni el administrador puede verla después.
    const hash = await bcrypt.hash(contrasena, 12)
    const [r] = await pool.query(
      `INSERT INTO usuarios (nombre, apellido, telefono, contrasena, id_rol, intentos_fallidos, activo)
       VALUES (?, ?, ?, ?, ?, 0, 1)`,
      [nombre, apellido, telefono, hash, id_rol]
    )
    res.status(201).json({ mensaje: `Usuario de ${NOMBRE_ROL[id_rol]} creado`, id_usuario: r.insertId })
  } catch (err) {
    console.error('Error al crear usuario:', err.message)
    res.status(500).json({ mensaje: 'Error en el servidor' })
  }
})

// ── Cambiar rol ───────────────────────────────────────────────────────
router.put('/:id/rol', body('id_rol').toInt().isIn(ROLES_VALIDOS).withMessage('Rol inválido'), async (req, res) => {
  if (responderErrores(req, res)) return
  const id = Number(req.params.id)
  const { id_rol } = req.body
  // Evita que el admin se quite a sí mismo el acceso al panel por error
  if (id === req.usuario.id_usuario) {
    return res.status(400).json({ mensaje: 'No puedes cambiar tu propio rol' })
  }
  try {
    const [r] = await pool.query('UPDATE usuarios SET id_rol = ? WHERE id_usuario = ?', [id_rol, id])
    if (r.affectedRows === 0) return res.status(404).json({ mensaje: 'Usuario no encontrado' })
    // Nota: si el usuario tiene una sesión abierta, su token aún dice el
    // rol anterior hasta que vuelva a iniciar sesión (máximo 8 horas).
    res.json({ mensaje: `Rol cambiado a ${NOMBRE_ROL[id_rol]}. El cambio aplica en su próximo inicio de sesión.` })
  } catch (err) {
    console.error('Error al cambiar rol:', err.message)
    res.status(500).json({ mensaje: 'Error en el servidor' })
  }
})

// ── Activar / desactivar ──────────────────────────────────────────────
// Un usuario desactivado no puede iniciar sesión. Es mejor que borrar:
// se conserva su historial de pedidos.
router.put('/:id/estado', async (req, res) => {
  const id = Number(req.params.id)
  const { activo } = req.body

  if (![0, 1, true, false].includes(activo)) {
    return res.status(400).json({ mensaje: 'El campo "activo" debe ser 0 o 1' })
  }
  if (id === req.usuario.id_usuario && !activo) {
    return res.status(400).json({ mensaje: 'No puedes desactivar tu propia cuenta' })
  }

  try {
    const [result] = await pool.query(
      'UPDATE usuarios SET activo = ? WHERE id_usuario = ?', [activo ? 1 : 0, id]
    )
    if (result.affectedRows === 0) {
      return res.status(404).json({ mensaje: 'Usuario no encontrado' })
    }
    res.json({ mensaje: activo ? 'Usuario activado' : 'Usuario desactivado' })
  } catch (err) {
    console.error('Error al cambiar estado:', err.message)
    res.status(500).json({ mensaje: 'Error en el servidor' })
  }
})

// ── Desbloquear (después de 5 contraseñas incorrectas) ────────────────
router.put('/:id/desbloquear', async (req, res) => {
  try {
    await pool.query('UPDATE usuarios SET intentos_fallidos = 0 WHERE id_usuario = ?', [req.params.id])
    res.json({ mensaje: 'Usuario desbloqueado' })
  } catch (err) {
    console.error('Error al desbloquear:', err.message)
    res.status(500).json({ mensaje: 'Error en el servidor' })
  }
})

// ── Eliminar ──────────────────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id)
  if (id === req.usuario.id_usuario) {
    return res.status(400).json({ mensaje: 'No puedes eliminar tu propia cuenta' })
  }
  try {
    // Los códigos de recuperación del usuario se borran con él
    await pool.query('DELETE FROM recuperacion_contrasena WHERE id_usuario = ?', [id])
    const [r] = await pool.query('DELETE FROM usuarios WHERE id_usuario = ?', [id])
    if (r.affectedRows === 0) return res.status(404).json({ mensaje: 'Usuario no encontrado' })
    res.json({ mensaje: 'Usuario eliminado' })
  } catch (err) {
    // La BD no deja borrar a alguien que tiene pedidos (llave foránea)
    if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_ROW_IS_REFERENCED') {
      return res.status(409).json({
        mensaje: 'Este usuario tiene pedidos registrados y no se puede eliminar. Desactívalo en su lugar.',
      })
    }
    console.error('Error al eliminar:', err.message)
    res.status(500).json({ mensaje: 'Error en el servidor' })
  }
})

module.exports = router
