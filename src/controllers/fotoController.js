// =====================================================================
//  controllers/fotoController.js — Fotos de los productos
// ---------------------------------------------------------------------
//  El administrador sube una foto desde el panel → se guarda en la
//  carpeta  uploads/productos/  del servidor y en la base de datos se
//  anota su dirección en productos.imagen_url, por ejemplo:
//      /api/uploads/productos/prod-12-1764612345678.jpg
//
//  La foto llega YA reducida desde el navegador (máx. 1200 px, ~150 KB),
//  así que aquí solo se valida y se guarda.
//
//  Seguridad:
//    - Solo administradores (ver routes/menu.js)
//    - Solo JPG, PNG o WEBP, máximo 4 MB
//    - El nombre del archivo lo pone el servidor (nunca el del usuario),
//      así nadie puede colar un archivo con nombre peligroso.
// =====================================================================

const fs = require('fs')
const path = require('path')
const multer = require('multer')
const pool = require('../db')

// Carpeta donde se guardan (se crea sola si no existe)
const CARPETA = path.join(__dirname, '..', '..', 'uploads', 'productos')
fs.mkdirSync(CARPETA, { recursive: true })

// Dirección pública con la que se sirven (ver src/index.js)
const URL_BASE = '/api/uploads/productos/'

const TIPOS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }
const MAX_BYTES = 4 * 1024 * 1024

// multer recibe el archivo del formulario (campo "foto") y lo guarda
const subir = multer({
  storage: multer.diskStorage({
    destination: CARPETA,
    filename: (req, file, cb) => cb(null, `prod-${Number(req.params.id)}-${Date.now()}${TIPOS[file.mimetype]}`),
  }),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (TIPOS[file.mimetype]) return cb(null, true)
    cb(Object.assign(new Error('Solo se aceptan fotos JPG, PNG o WEBP'), { status: 400 }))
  },
}).single('foto')

// ¿Esta imagen_url es una foto que guardamos nosotros? → nombre del archivo
const archivoPropio = (url) => {
  if (typeof url !== 'string' || !url.startsWith(URL_BASE)) return null
  const nombre = path.basename(url)
  return /^prod-\d+-\d+\.(jpg|png|webp)$/.test(nombre) ? nombre : null
}

// Borra del disco una foto anterior (si era nuestra). Sin errores si no existe.
const borrarArchivo = (url) => {
  const nombre = archivoPropio(url)
  if (nombre) fs.unlink(path.join(CARPETA, nombre), () => {})
}

// POST /api/menu/productos/:id/foto   (formulario multipart, campo "foto")
const subirFoto = (req, res) => {
  subir(req, res, async (err) => {
    if (err) {
      const mensaje = err.code === 'LIMIT_FILE_SIZE' ? 'La foto pesa más de 4 MB' : (err.status ? err.message : 'No se pudo recibir la foto')
      return res.status(400).json({ mensaje })
    }
    if (!req.file) return res.status(400).json({ mensaje: 'No se envió ninguna foto' })

    try {
      const [[prod]] = await pool.query('SELECT imagen_url FROM productos WHERE id_producto = ?', [req.params.id])
      if (!prod) {
        fs.unlink(req.file.path, () => {})
        return res.status(404).json({ mensaje: 'Producto no encontrado' })
      }
      const url = URL_BASE + req.file.filename
      await pool.query('UPDATE productos SET imagen_url = ? WHERE id_producto = ?', [url, req.params.id])
      borrarArchivo(prod.imagen_url)   // la foto anterior ya no se usa
      res.json({ mensaje: 'Foto guardada', imagen_url: url })
    } catch (e) {
      fs.unlink(req.file.path, () => {})
      console.error('Error al guardar foto:', e.message)
      res.status(500).json({ mensaje: 'Error al guardar la foto' })
    }
  })
}

// DELETE /api/menu/productos/:id/foto — vuelve al ícono de su categoría
const quitarFoto = async (req, res) => {
  try {
    const [[prod]] = await pool.query('SELECT imagen_url FROM productos WHERE id_producto = ?', [req.params.id])
    if (!prod) return res.status(404).json({ mensaje: 'Producto no encontrado' })
    await pool.query('UPDATE productos SET imagen_url = NULL WHERE id_producto = ?', [req.params.id])
    borrarArchivo(prod.imagen_url)
    res.json({ mensaje: 'Foto quitada' })
  } catch (e) {
    console.error('Error al quitar foto:', e.message)
    res.status(500).json({ mensaje: 'Error al quitar la foto' })
  }
}

module.exports = { subirFoto, quitarFoto, CARPETA, archivoPropio }
