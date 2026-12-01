// =====================================================================
//  routes/menu.js — Categorías, productos y fotos (todas bajo /api/menu)
//  Ver lo público y lo que solo puede hacer el administrador.
// =====================================================================

const router = require('express').Router()
const { getCategorias, getProductos, getPromociones, getAdminProductos, agregarProducto, editarProducto, eliminarProducto } = require('../controllers/menuController')
const { subirFoto, quitarFoto } = require('../controllers/fotoController')
const { verificarToken, soloAdmin } = require('../middleware/auth')

// Público (cualquiera puede ver el menú)
router.get('/categorias',           getCategorias)
router.get('/productos',            getProductos)
router.get('/promociones',          getPromociones)

// Solo administrador
router.get('/admin/productos',      verificarToken, soloAdmin, getAdminProductos)
router.post('/productos',           verificarToken, soloAdmin, agregarProducto)
router.put('/productos/:id',        verificarToken, soloAdmin, editarProducto)
router.delete('/productos/:id',     verificarToken, soloAdmin, eliminarProducto)
router.post('/productos/:id/foto',  verificarToken, soloAdmin, subirFoto)    // subir/cambiar foto
router.delete('/productos/:id/foto', verificarToken, soloAdmin, quitarFoto)  // quitar foto

module.exports = router
