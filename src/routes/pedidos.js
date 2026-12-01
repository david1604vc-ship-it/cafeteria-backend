// =====================================================================
//  routes/pedidos.js — URLs de pedidos y quién puede usar cada una
// ---------------------------------------------------------------------
//  Cada línea dice:  MÉTODO  URL  →  [middlewares]  →  controlador
//  Los middlewares se ejecutan en orden: primero verificarToken (¿inició
//  sesión?), luego permitirRoles (¿su rol puede?), y al final el controlador.
//
//  Todas empiezan con /api/pedidos (ver src/index.js)
// =====================================================================

const router = require('express').Router()
const c = require('../controllers/pedidoController')
const { verificarToken, permitirRoles } = require('../middleware/auth')

const ADMIN  = 'administrador'
const COCINA = 'cocina'
const CAJERO = 'cajero'

// Todas las rutas de pedidos requieren sesión iniciada
router.use(verificarToken)

// ── Cliente ────────────────────────────────────────────────────────────
router.post('/',     permitirRoles('cliente', ADMIN), c.crearPedido)     // hacer un pedido desde la app
router.get('/mis',   c.getMisPedidos)                                    // mis pedidos

// ── Cocina ─────────────────────────────────────────────────────────────
router.get('/cocina', permitirRoles(COCINA, ADMIN), c.getPedidosCocina)  // pedidos por preparar

// ── Caja ───────────────────────────────────────────────────────────────
router.get('/caja',        permitirRoles(CAJERO, ADMIN), c.getPedidosCaja)        // ?vista=activos|hoy
router.get('/caja/corte',  permitirRoles(CAJERO, ADMIN), c.getCorteCaja)          // corte del día
router.post('/mostrador',  permitirRoles(CAJERO, ADMIN), c.crearPedidoMostrador)  // venta en caja
router.put('/:id/cobrar',  permitirRoles(CAJERO, ADMIN), c.cobrarPedido)          // cobrar un pedido

// ── Cambiar estado (cada rol solo puede ciertos cambios; ver el controlador)
router.put('/:id/estado', permitirRoles(COCINA, CAJERO, ADMIN), c.actualizarEstado)

// ── Administrador ──────────────────────────────────────────────────────
router.get('/todos',     permitirRoles(ADMIN), c.getTodosPedidos)
router.get('/stats/hoy', permitirRoles(ADMIN, CAJERO), c.getStatsHoy)

module.exports = router
