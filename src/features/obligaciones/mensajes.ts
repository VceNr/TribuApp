import { formatoFecha } from '../../lib/formato'
import { MESES, etiquetaConcepto, sumarPorConcepto, type Linea, type Periodo } from './calculos'

/** "$1.234.567" sin espacio, como se envía por WhatsApp. */
export const montoWhatsApp = (n: number) =>
  `$${new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 }).format(n || 0)}`

export interface ConceptoMensaje {
  concepto: string
  monto: number
  vencimiento: string | null
  /** Solo Cobranza: a qué corresponde. */
  detalle?: string
}

/** En los mensajes al cliente algunos conceptos llevan un nombre más descriptivo. */
const NOMBRE_EN_MENSAJE: Record<string, string> = {
  HONORARIOS: 'Honorarios mensuales',
  IMPUESTOS: 'Impuestos mensuales',
}
export const etiquetaMensual = (concepto: string, detalle?: string) => {
  const nombre = NOMBRE_EN_MENSAJE[concepto] ?? etiquetaConcepto(concepto)
  return detalle?.trim() ? `${nombre} (${detalle.trim()})` : nombre
}

/** Mensaje compacto de la obligación mensual. Los asteriscos son negrita en WhatsApp. */
export function mensajeMensual(p: Periodo, conceptos: ConceptoMensaje[]): string {
  const visibles = conceptos.filter((c) => c.monto > 0)
  const total = visibles.reduce((s, c) => s + c.monto, 0)
  const detalle = visibles
    .map(
      (c) =>
        `• *${etiquetaMensual(c.concepto, c.detalle)}:* ${montoWhatsApp(c.monto)}` +
        (c.vencimiento ? `\n   Vence: ${formatoFecha(c.vencimiento)}` : ''),
    )
    .join('\n')
  return (
    `Buen día 😊\n\n` +
    `Le enviamos el detalle de sus obligaciones mensuales para el período de ${MESES[p.mes - 1].toLowerCase()} ${p.anio}:\n\n` +
    `📋 *OBLIGACIÓN MENSUAL · ${MESES[p.mes - 1].toUpperCase()} ${p.anio}*\n\n` +
    `${detalle}\n\n` +
    `💰 *TOTAL A PAGAR: ${montoWhatsApp(total)}*\n\n` +
    `Por favor, revise los montos indicados. Si tiene alguna duda, puede contactarnos.\n\n` +
    `Saludos cordiales ✨`
  )
}

/** Cobros pendientes acumulados: mismo texto del sistema original. */
export function mensajePendientes(deuda: Linea[]): string {
  const total = deuda.reduce((s, l) => s + l.saldo, 0)
  const porConcepto = sumarPorConcepto(deuda)
    .map(([n, v]) => `• *${etiquetaMensual(n)}:* ${montoWhatsApp(v)}`)
    .join('\n')
  const porPeriodo = deuda
    .map((l) => `• ${MESES[l.mes - 1]} ${l.anio} · ${etiquetaMensual(l.cargo.concepto, l.cargo.detalle)}: ${montoWhatsApp(l.saldo)}`)
    .join('\n')
  return (
    `Buen día estimado 😊\n\n` +
    `Le escribimos para recordarle que, según nuestros registros, aún se encuentra pendiente el pago de los siguientes conceptos:\n\n` +
    `📌 *COBROS PENDIENTES ACUMULADOS*\n\n${porConcepto}\n\n` +
    `🗓️ *Detalle por período:*\n${porPeriodo}\n\n` +
    `💰 *SALDO PENDIENTE: ${montoWhatsApp(total)}*\n\n` +
    `Agradecemos mucho su gestión. Si el pago ya fue realizado, por favor envíanos el comprobante para actualizar nuestros registros.\n\n` +
    `Saludos cordiales ✨`
  )
}

/** Enlace wa.me con el prefijo de Chile. El teléfono va en la ruta, el texto codificado. */
export function enlaceWhatsApp(telefono: string, mensaje: string): string {
  const numero = telefono.replace(/\D/g, '')
  return `https://wa.me/${numero.startsWith('56') ? numero : `56${numero}`}?text=${encodeURIComponent(mensaje)}`
}
