// =====================================================================
//  services/mensajes.js — Envío del código de recuperación (Twilio)
//  Cafetería 2 ITLC
// ---------------------------------------------------------------------
//  Twilio es un servicio que manda SMS y WhatsApp por medio de su API.
//  Se configura con estas variables en el archivo .env:
//
//    TWILIO_ACCOUNT_SID   = ACxxxxxxxx   (console.twilio.com → Account Info)
//    TWILIO_AUTH_TOKEN    = xxxxxxxx     (mismo lugar; es secreto)
//    TWILIO_CANAL         = sms | whatsapp        (por defecto: sms)
//    TWILIO_PHONE         = +1XXXXXXXXXX  número de Twilio que manda los SMS
//    TWILIO_WHATSAPP_FROM = whatsapp:+14155238886  (solo para WhatsApp)
//    TWILIO_SANDBOX_CODE  = palabra-palabra        (solo WhatsApp sandbox)
//
//  ⚠️ CUENTA DE PRUEBA (Trial): solo puede mandar SMS a números que
//     verificaste en console.twilio.com → Phone Numbers → Verified Caller IDs,
//     y los mensajes llegan con el texto "Sent from your Twilio trial account".
//     Para mandar a cualquier número hay que activar la cuenta (Upgrade).
//
//  MODO PRUEBA LOCAL (sin gastar saldo):
//    RECUPERACION_MODO_PRUEBA=true  → no manda nada; escribe el código en la
//    consola del servidor. Solo funciona si NODE_ENV no es "production".
// =====================================================================

const twilio = require('twilio')
require('dotenv').config({ quiet: true })

const CANAL = (process.env.TWILIO_CANAL || 'sms').toLowerCase()
const LADA_PAIS = '+52'   // México

const modoPrueba = () =>
  process.env.RECUPERACION_MODO_PRUEBA === 'true' && process.env.NODE_ENV !== 'production'

// El cliente de Twilio se crea solo la primera vez que se necesita
// (así el servidor arranca aunque Twilio no esté configurado)
let cliente = null
const obtenerCliente = () => {
  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
    throw Object.assign(new Error('Twilio no está configurado'), { code: 'SIN_CONFIG' })
  }
  if (!cliente) cliente = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
  return cliente
}

// SIN acentos a propósito: un SMS con acentos (í, ó…) usa otra codificación
// que solo admite 70 caracteres por mensaje, y Twilio cobra por cada pedazo.
// Sin acentos caben 160 → este texto cuesta 1 SMS en lugar de 2.
const textoDelCodigo = (codigo) =>
  `Cafeteria 2 ITLC: tu codigo de verificacion es ${codigo}. Vence en 5 minutos. No lo compartas.`

// ── SMS ────────────────────────────────────────────────────────────────
const enviarPorSMS = async (telefono, codigo) => {
  if (!process.env.TWILIO_PHONE) {
    throw Object.assign(new Error('Falta TWILIO_PHONE'), { code: 'SIN_CONFIG' })
  }
  await obtenerCliente().messages.create({
    from: process.env.TWILIO_PHONE,
    to: `${LADA_PAIS}${telefono}`,
    body: textoDelCodigo(codigo),
  })
}

// ── WhatsApp (sandbox) ─────────────────────────────────────────────────
// Cada usuario debe mandar antes "join <código>" al +1 415 523 8886.
const WHATSAPP_FROM = process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886'
const WHATSAPP_TEMPLATE_SID = process.env.TWILIO_WHATSAPP_TEMPLATE_SID || 'HX2294f92c7a197a9fd5889d4835900a7c'

const enviarPorWhatsApp = async (telefono, codigo) => {
  const to = `whatsapp:${LADA_PAIS}${telefono}`
  // 1er intento: plantilla pre-aprobada (funciona fuera de la ventana de 24 h)
  try {
    await obtenerCliente().messages.create({
      from: WHATSAPP_FROM, to,
      contentSid: WHATSAPP_TEMPLATE_SID,
      contentVariables: JSON.stringify({ 1: codigo }),
    })
    return
  } catch (err) {
    // Errores del canal se reportan; cualquier otro → probar mensaje libre
    if ([63007, 63015, 63016].includes(err.code)) throw err
  }
  // 2do intento: mensaje libre (dentro de las 24 h después del "join")
  await obtenerCliente().messages.create({ from: WHATSAPP_FROM, to, body: textoDelCodigo(codigo) })
}

// ── Traducir errores de Twilio a mensajes que el usuario entienda ──────
// Lista completa: https://www.twilio.com/docs/api/errors
const explicarError = (err) => {
  const sandbox = process.env.TWILIO_SANDBOX_CODE
    ? `Desde tu WhatsApp manda "join ${process.env.TWILIO_SANDBOX_CODE}" al +1 415 523 8886 e inténtalo de nuevo.`
    : 'Vincula tu WhatsApp al sandbox de Twilio e inténtalo de nuevo.'
  switch (err.code) {
    case 'SIN_CONFIG':
      return 'El envío de mensajes no está configurado en el servidor. Avisa al administrador.'
    case 21608: // cuenta trial → número no verificado
      return 'Este número no está verificado en la cuenta de prueba de Twilio. El administrador debe agregarlo en Twilio (Verified Caller IDs).'
    case 21408: // sin permiso para mandar a ese país
      return 'La cuenta de Twilio no tiene permiso para enviar SMS a México. Actívalo en Twilio → Messaging → Settings → Geo permissions.'
    case 21211: case 21614:
      return 'El número de teléfono no es válido para recibir SMS.'
    case 20003:
      return 'Las credenciales de Twilio son incorrectas. Avisa al administrador.'
    case 63015: case 63016:
      return `No pudimos enviarte el WhatsApp. ${sandbox}`
    case 63007:
      return 'El canal de WhatsApp no está activado en la cuenta de Twilio.'
    case 63038:
      return 'Se alcanzó el límite diario de mensajes de prueba de Twilio. Inténtalo mañana.'
    default:
      return 'No se pudo enviar el código en este momento. Inténtalo de nuevo más tarde.'
  }
}

// ── Función principal ──────────────────────────────────────────────────
// Devuelve { ok: true, canal } o { ok: false, mensaje } (nunca lanza error)
const enviarCodigoVerificacion = async (telefono, codigo) => {
  if (modoPrueba()) {
    console.log(`[MODO PRUEBA] Código para ***${telefono.slice(-4)}: ${codigo} (no se envió ningún mensaje)`)
    return { ok: true, canal: 'prueba' }
  }
  try {
    if (CANAL === 'whatsapp') await enviarPorWhatsApp(telefono, codigo)
    else await enviarPorSMS(telefono, codigo)
    // Nunca se escribe el código en los logs reales
    console.log(`Código de recuperación enviado por ${CANAL} a ***${telefono.slice(-4)}`)
    return { ok: true, canal: CANAL }
  } catch (err) {
    console.error(`Twilio (${CANAL}) falló:`, err.code, '-', err.message)
    return { ok: false, mensaje: explicarError(err) }
  }
}

module.exports = { enviarCodigoVerificacion, explicarError, CANAL }
