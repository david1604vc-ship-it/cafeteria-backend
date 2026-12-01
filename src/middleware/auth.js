// =====================================================================
//  middleware/auth.js — ¿Quién hace la petición y qué puede hacer?
//  Cafetería 2 ITLC
// ---------------------------------------------------------------------
//  Un "middleware" es una función que Express ejecuta ANTES del controlador.
//  Recibe (req, res, next):
//    - si todo está bien, llama a next() y la petición sigue su camino
//    - si no, responde con un error y la petición se detiene ahí
//
//  Aquí hay dos tipos:
//    1. verificarToken   → ¿la persona inició sesión? (lee el JWT)
//    2. permitirRoles()  → ¿su rol tiene permiso para esta ruta?
//
//  Se usan así en las rutas:
//    router.get('/cocina', verificarToken, permitirRoles('cocina', 'administrador'), controlador)
// =====================================================================

const jwt = require('jsonwebtoken')
require('dotenv').config({ quiet: true })

// ── Roles del sistema ────────────────────────────────────────────────
// Deben coincidir con la tabla "roles" de la base de datos.
const ROLES = Object.freeze({
  ADMINISTRADOR: 1,
  CLIENTE:       2,
  COCINA:        3,
  CAJERO:        4,
})

// Nombre de cada rol según su id (para cuando solo tenemos el número)
const NOMBRE_ROL = Object.freeze({
  1: 'administrador',
  2: 'cliente',
  3: 'cocina',
  4: 'cajero',
})

// ── Funciones puras (no tocan nada externo; fáciles de probar) ────────

// "Bearer eyJhbGci..." → "eyJhbGci..."
const extraerTokenDeHeader = (authHeader) =>
  authHeader && authHeader.split(' ')[1]

const esAdmin = (usuario) => usuario?.id_rol === ROLES.ADMINISTRADOR

// Devuelve el nombre del rol del usuario ('cocina', 'cajero', ...)
const rolDe = (usuario) => NOMBRE_ROL[usuario?.id_rol]

// ── 1. verificarToken ────────────────────────────────────────────────
// El frontend manda en cada petición el header:
//     Authorization: Bearer <token>
// El token (JWT) lo firmó el backend al iniciar sesión con JWT_SECRET.
// Si la firma es válida y no ha expirado, sabemos quién es el usuario
// y lo guardamos en req.usuario para que el controlador lo use.
const verificarToken = (req, res, next) => {
  const token = extraerTokenDeHeader(req.headers.authorization)

  if (!token) {
    return res.status(401).json({ mensaje: 'Acceso no autorizado' })
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: 'cafeteria-itlc',
    })
    // decoded = { id_usuario, id_rol, rol, iat, exp, iss }
    req.usuario = { ...decoded }
    next()
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ mensaje: 'Sesión expirada, inicia sesión nuevamente' })
    }
    return res.status(403).json({ mensaje: 'Token inválido' })
  }
}

// ── 2. permitirRoles(...roles) ───────────────────────────────────────
// Es una función que CREA un middleware (función de orden superior).
//   permitirRoles('cajero', 'administrador')
// devuelve un middleware que solo deja pasar a cajeros y administradores.
// Siempre se usa DESPUÉS de verificarToken (necesita req.usuario).
const permitirRoles = (...rolesPermitidos) => (req, res, next) => {
  if (!rolesPermitidos.includes(rolDe(req.usuario))) {
    return res.status(403).json({ mensaje: 'No tienes permiso para esta acción' })
  }
  next()
}

// Atajo que ya se usaba en varias rutas
const soloAdmin = permitirRoles('administrador')

module.exports = {
  ROLES,
  NOMBRE_ROL,
  verificarToken,
  permitirRoles,
  soloAdmin,
  // Exportadas para las pruebas
  extraerTokenDeHeader,
  esAdmin,
  rolDe,
}
