const express    = require('express')
const cors       = require('cors')
const helmet     = require('helmet')
const rateLimit  = require('express-rate-limit')
const hpp        = require('hpp')
require('dotenv').config({ quiet: true })

const app = express()

// Necesario detrás del proxy de Render/Railway para que req.ip sea real
app.set('trust proxy', 1)

// ── Seguridad
app.use(helmet())
app.use(cors({
  origin: function(origin, callback) {
    // Orígenes extra configurables: CORS_ORIGIN=https://app.vercel.app,https://otro.com
    const extraOrigins = (process.env.CORS_ORIGIN || '')
      .split(',')
      .map(o => o.trim())
      .filter(Boolean)
    // Permitir cualquier subdominio de vercel.app (producción y previews)
    const esDominioVercel = /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin || '')
    // Dominio propio en E-nova (con y sin www, http y https)
    const esDominioPropio = /^https?:\/\/(www\.)?cafeteria-2\.com$/.test(origin || '')
    // Permitir localhost, devtunnels y orígenes configurados
    if (!origin || 
        origin.includes('localhost') || 
        origin.includes('devtunnels.ms') ||
        esDominioVercel ||
        esDominioPropio ||
        extraOrigins.includes(origin)) {
      callback(null, true)
    } else {
      callback(new Error('No permitido por CORS'))
    }
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}))
app.use(express.json({ limit: '10kb' }))
app.use(hpp())

// ── Límite general de peticiones por IP
// Las pantallas de cocina y caja se actualizan solas cada ~5 segundos
// (≈180 peticiones cada 15 min por pantalla). Además, en una escuela muchos
// celulares salen a internet con la MISMA IP. Por eso el límite es amplio;
// el límite estricto está en login/registro/recuperación (abajo).
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 2000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { mensaje: 'Demasiadas peticiones, intenta más tarde' }
}))

// ── Rate limiting estricto para auth
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  message: { mensaje: 'Demasiados intentos, intenta en 15 minutos' }
})
app.use('/api/auth/login',     authLimiter)
app.use('/api/auth/registro',  authLimiter)
app.use('/api/auth/recuperar', authLimiter)

// ── Fotos de productos subidas desde el panel
// Se sirven como archivos estáticos en /api/uploads/... (en E-nova solo
// /api llega a Node, por eso van bajo /api). "cross-origin" permite que
// el frontend las muestre aunque esté en otro dominio (p. ej. en desarrollo).
app.use('/api/uploads', (req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
  next()
}, express.static(require('path').join(__dirname, '..', 'uploads'), {
  maxAge: '7d',          // el navegador las guarda una semana (cada foto nueva tiene otro nombre)
  index: false,
  dotfiles: 'deny',
}))

// ── Rutas
app.use('/api/auth',    require('./routes/auth'))
app.use('/api/menu',    require('./routes/menu'))
app.use('/api/pedidos', require('./routes/pedidos'))
app.use('/api/usuarios', require('./routes/usuarios'))  
app.get('/', (req, res) => res.json({ mensaje: 'API Cafetería ITLC funcionando ✅' }))

// ── Manejo de errores global
app.use((err, req, res, next) => {
  console.error('Error:', err.message)
  res.status(err.status || 500).json({
    mensaje: process.env.NODE_ENV === 'production'
      ? 'Error en el servidor'
      : err.message
  })
})

const PORT = process.env.PORT || 4000
const server = app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`)
})

server.on('error', (err) => {
  console.error('Error al iniciar servidor:', err.message)
})

// Ante un error no controlado el proceso queda en un estado incierto:
// se registra y se termina para que la plataforma (Render/E-nova) lo reinicie limpio.
process.on('uncaughtException', (err) => {
  console.error('Error no capturado:', err)
  process.exit(1)
})

process.on('unhandledRejection', (err) => {
  console.error('Promesa rechazada sin manejar:', err)
  process.exit(1)
})
