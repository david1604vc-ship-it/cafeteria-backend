// Pruebas de las funciones puras (no necesitan base de datos)
// Ejecutar: npm test
const { test } = require('node:test')
const assert = require('node:assert/strict')

const { normalizarProductos, crearFolio } = require('../src/controllers/pedidoController')
const {
  esTelefonoValido, esPasswordValida, calcularIntentosRestantes,
} = require('../src/controllers/authController')
const { extraerTokenDeHeader, esAdmin } = require('../src/middleware/auth')

test('normalizarProductos: rechaza pedidos vacíos o mal formados', () => {
  assert.ok(normalizarProductos(undefined).error)
  assert.ok(normalizarProductos([]).error)
  assert.ok(normalizarProductos('hola').error)
  assert.ok(normalizarProductos([{ id_producto: 'x', cantidad: 1 }]).error)
})

test('normalizarProductos: rechaza cantidades inválidas', () => {
  for (const cantidad of [0, -5, 0.5, '2.5', null, 51]) {
    assert.ok(normalizarProductos([{ id_producto: 1, cantidad }]).error, `cantidad ${cantidad}`)
  }
})

test('normalizarProductos: junta productos repetidos y respeta el máximo', () => {
  const { items } = normalizarProductos([
    { id_producto: 1, cantidad: 2 },
    { id_producto: '1', cantidad: '3' },
    { id_producto: 2, cantidad: 1 },
  ])
  assert.deepEqual(items, [
    { id_producto: 1, cantidad: 5 },
    { id_producto: 2, cantidad: 1 },
  ])
  assert.ok(normalizarProductos([
    { id_producto: 1, cantidad: 30 }, { id_producto: 1, cantidad: 30 },
  ]).error)
})

test('crearFolio: rellena a 4 dígitos y crece sin límite', () => {
  assert.equal(crearFolio(7), '#0007')
  assert.equal(crearFolio(1234), '#1234')
  assert.equal(crearFolio(98765), '#98765')
})

test('validaciones de auth', () => {
  assert.equal(esTelefonoValido('5512345678'), true)
  assert.equal(esTelefonoValido('55123'), false)
  assert.equal(esTelefonoValido(5512345678), false)
  assert.equal(esPasswordValida('abc12345'), true)
  assert.equal(esPasswordValida('abcdefgh'), false)
  assert.equal(esPasswordValida('1234567'), false)
  assert.equal(calcularIntentosRestantes(0), 4)
  assert.equal(calcularIntentosRestantes(4), 0)
})

test('middleware: token y rol', () => {
  assert.equal(extraerTokenDeHeader('Bearer abc'), 'abc')
  assert.equal(extraerTokenDeHeader(undefined), undefined)
  assert.equal(esAdmin({ id_rol: 1 }), true)
  assert.equal(esAdmin({ id_rol: 2 }), false)
})

// ── Permisos por rol ──────────────────────────────────────────────────
const { puedeCambiarEstado } = require('../src/controllers/pedidoController')
const { rolDe } = require('../src/middleware/auth')

test('rolDe: traduce id_rol a nombre', () => {
  assert.equal(rolDe({ id_rol: 1 }), 'administrador')
  assert.equal(rolDe({ id_rol: 3 }), 'cocina')
  assert.equal(rolDe({ id_rol: 4 }), 'cajero')
  assert.equal(rolDe(undefined), undefined)
})

test('cocina: solo pendiente → preparando → listo', () => {
  assert.equal(puedeCambiarEstado('cocina', 'pendiente', 'preparando'), true)
  assert.equal(puedeCambiarEstado('cocina', 'preparando', 'listo'), true)
  assert.equal(puedeCambiarEstado('cocina', 'listo', 'entregado'), false)
  assert.equal(puedeCambiarEstado('cocina', 'pendiente', 'cancelado'), false)
  assert.equal(puedeCambiarEstado('cocina', 'pendiente', 'listo'), false)
})

test('cajero: entrega lo listo y puede cancelar lo no entregado', () => {
  assert.equal(puedeCambiarEstado('cajero', 'listo', 'entregado'), true)
  assert.equal(puedeCambiarEstado('cajero', 'pendiente', 'cancelado'), true)
  assert.equal(puedeCambiarEstado('cajero', 'pendiente', 'preparando'), false)
  assert.equal(puedeCambiarEstado('cajero', 'entregado', 'cancelado'), false)
})

test('administrador puede todo; cliente nada; estados inválidos nunca', () => {
  assert.equal(puedeCambiarEstado('administrador', 'entregado', 'pendiente'), true)
  assert.equal(puedeCambiarEstado('cliente', 'pendiente', 'cancelado'), false)
  assert.equal(puedeCambiarEstado('administrador', 'pendiente', 'volando'), false)
  assert.equal(puedeCambiarEstado('administrador', 'listo', 'listo'), false)
})

// ── Fotos: solo se borran archivos propios con nombre válido ───────────
const { archivoPropio } = require('../src/controllers/fotoController')

test('archivoPropio: reconoce solo fotos subidas por el sistema', () => {
  assert.equal(archivoPropio('/api/uploads/productos/prod-12-1764612345678.jpg'), 'prod-12-1764612345678.jpg')
  assert.equal(archivoPropio('https://otra.com/foto.jpg'), null)
  assert.equal(archivoPropio('/api/uploads/productos/../../.env'), null)
  assert.equal(archivoPropio('/api/uploads/productos/hack.php'), null)
  assert.equal(archivoPropio(null), null)
})
