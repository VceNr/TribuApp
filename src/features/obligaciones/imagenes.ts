import { formatoCLP } from '../../lib/formato'
import { etiquetaMensual } from './mensajes'
import type { Pago } from '../../types/datos'
import {
  MESES,
  estadoDeCelda,
  etiquetaConcepto,
  type Linea,
  type Periodo,
  type reporteAnual,
} from './calculos'

/** Imágenes para copiar o descargar, portadas del sistema original con la paleta de TribuApp. */

const AZUL = '#32508C'
const TINTA = '#1f2937'
const GRIS = '#8C8C8C'

function lienzo(ancho: number, alto: number, titulo: string, subtitulo = '') {
  const canvas = document.createElement('canvas')
  canvas.width = ancho
  canvas.height = alto
  const c = canvas.getContext('2d')!
  c.fillStyle = '#fff'
  c.fillRect(0, 0, ancho, alto)
  c.fillStyle = AZUL
  c.fillRect(0, 0, ancho, subtitulo ? 105 : 86)
  c.fillStyle = '#fff'
  c.font = 'bold 28px Segoe UI, Arial'
  c.fillText(titulo, 32, subtitulo ? 43 : 52)
  if (subtitulo) {
    c.font = '21px Segoe UI, Arial'
    c.fillText(subtitulo, 32, 78)
  }
  return { canvas, c }
}

/** Detalle de cobros pendientes (máximo 12 líneas, como el original). */
export function imagenDeuda(deuda: Linea[]): HTMLCanvasElement {
  const visibles = deuda.slice(0, 12)
  const ancho = 900
  const { canvas, c } = lienzo(ancho, 250 + visibles.length * 42, '📌 Detalle de deuda')
  c.fillStyle = TINTA
  c.font = 'bold 21px Segoe UI, Arial'
  c.fillText('PERÍODO Y CONCEPTO', 48, 132)
  c.textAlign = 'right'
  c.fillText('SALDO', 852, 132)
  c.textAlign = 'left'
  c.strokeStyle = '#d9dfeb'
  c.beginPath()
  c.moveTo(48, 150)
  c.lineTo(852, 150)
  c.stroke()
  c.font = '19px Segoe UI, Arial'
  let y = 190
  for (const l of visibles) {
    c.fillStyle = TINTA
    c.fillText(`${MESES[l.mes - 1]} ${l.anio} · ${etiquetaMensual(l.cargo.concepto, l.cargo.detalle)}`, 48, y)
    c.textAlign = 'right'
    c.fillText(formatoCLP(l.saldo), 852, y)
    c.textAlign = 'left'
    y += 42
  }
  c.fillStyle = AZUL
  c.fillRect(38, y - 4, 824, 2)
  c.font = 'bold 25px Segoe UI, Arial'
  c.fillText('Saldo pendiente', 48, y + 43)
  c.textAlign = 'right'
  c.fillText(formatoCLP(deuda.reduce((s, l) => s + l.saldo, 0)), 852, y + 43)
  return canvas
}

export function imagenPagos(filas: { pago: Pago; empresa: string }[]): HTMLCanvasElement {
  const { canvas, c } = lienzo(900, 190 + filas.length * 38, 'TRIBUTEK · Pagos registrados')
  c.fillStyle = TINTA
  c.font = '17px Segoe UI, Arial'
  filas.forEach(({ pago, empresa }, i) =>
    c.fillText(
      `${pago.fecha} · ${empresa} · ${formatoCLP(pago.monto)} · ${pago.concepto_destino} · ${pago.glosa || 'Sin glosa'}`,
      40,
      125 + i * 38,
    ),
  )
  return canvas
}

const FONDO_CELDA = { parcial: '#fff3cf', pendiente: '#F2D9D0', pagado: '#d9f2e7', '': '#f8fafc' }

export function imagenReporteAnual(
  r: ReturnType<typeof reporteAnual>,
  o: { empresa: string; rut: string; anio: number; actual: Periodo; ganancias: boolean },
): HTMLCanvasElement {
  const meses = MESES.map((nombre, indice) => ({ nombre, indice })).filter(
    (m) => r.primerMes >= 0 && m.indice >= r.primerMes,
  )
  const x = 260
  const cw = 152
  const arriba = 160
  const pie = [
    { titulo: 'TOTAL', valores: r.totales.map((t) => t.monto), rosado: false },
    ...(o.ganancias ? [{ titulo: 'GANANCIAS', valores: r.ganancias, rosado: true }] : []),
    { titulo: 'ABONADO', valores: r.totales.map((t) => t.pagado), rosado: false },
    { titulo: 'SALDO', valores: r.totales.map((t) => t.saldo), rosado: false },
  ]
  const ancho = Math.max(1400, 300 + meses.length * cw)
  const { canvas, c } = lienzo(
    ancho,
    260 + r.filas.length * 74 + pie.length * 48,
    `TRIBUTEK | REPORTE ANUAL ${o.anio}`,
    `${o.empresa} · ${o.rut}`,
  )
  c.fillStyle = TINTA
  c.font = '17px Arial'
  c.fillText('Total por servicio · Verde: pagado · Rosado: pendiente · Amarillo: abono parcial', 30, 137)

  c.fillStyle = AZUL
  c.fillRect(20, arriba, ancho - 40, 38)
  c.fillStyle = '#fff'
  c.font = 'bold 16px Arial'
  c.fillText('SERVICIO', 30, 185)
  meses.forEach((m, i) => c.fillText(m.nombre.toUpperCase(), x + i * cw + 5, 185))

  r.filas.forEach((fila, fi) => {
    const y = arriba + 38 + fi * 74
    c.fillStyle = '#f5f6f8'
    c.fillRect(20, y, 240, 73)
    c.fillStyle = TINTA
    c.font = 'bold 17px Arial'
    c.fillText(etiquetaConcepto(fila.nombre), 30, y + 40)
    meses.forEach((m, i) => {
      const v = fila.celdas[m.indice]
      c.fillStyle = FONDO_CELDA[estadoDeCelda(v, o.anio, m.indice + 1, o.actual)]
      c.fillRect(x + i * cw + 3, y + 3, cw - 8, 67)
      c.strokeStyle = '#dce1e8'
      c.strokeRect(x + i * cw + 3, y + 3, cw - 8, 67)
      c.fillStyle = TINTA
      c.font = '16px Arial'
      const textos =
        v.monto || v.pagado
          ? [
              formatoCLP(v.monto),
              ...(v.pagado > 0 && v.saldo > 0 ? [`Abono ${formatoCLP(v.pagado)}`, `Saldo ${formatoCLP(v.saldo)}`] : []),
              // La celda admite tres líneas: el detalle va solo si no hay abono parcial.
              ...(v.detalles?.length && !(v.pagado > 0 && v.saldo > 0) ? [v.detalles.join(', ').slice(0, 16)] : []),
            ]
          : ['—']
      textos.forEach((t, j) => c.fillText(t, x + i * cw + 5, y + 20 + j * 21))
    })
  })

  let y = arriba + 38 + r.filas.length * 74
  for (const fila of pie) {
    c.fillStyle = '#f5f6f8'
    c.fillRect(20, y, 240, 46)
    c.fillStyle = AZUL
    c.font = 'bold 17px Arial'
    c.fillText(fila.titulo, 30, y + 29)
    meses.forEach((m, i) => {
      c.fillStyle = fila.rosado ? '#F2D9D0' : '#f8fafc'
      c.fillRect(x + i * cw + 3, y + 3, cw - 8, 40)
      c.strokeStyle = '#dce1e8'
      c.strokeRect(x + i * cw + 3, y + 3, cw - 8, 40)
      c.fillStyle = TINTA
      c.fillText(formatoCLP(fila.valores[m.indice]), x + i * cw + 9, y + 29)
    })
    y += 48
  }
  c.fillStyle = GRIS
  c.font = '16px Arial'
  c.fillText(
    o.ganancias
      ? 'Ganancias: montos registrados por servicios propios, pagados o pendientes. No descuenta gastos.'
      : 'Solo consulta. Desglose únicamente en abonos parciales.',
    30,
    y + 30,
  )
  return canvas
}

export async function copiarImagen(canvas: HTMLCanvasElement): Promise<boolean> {
  try {
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'))
    if (!blob || !('ClipboardItem' in window)) return false
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
    return true
  } catch {
    return false
  }
}

export function descargarImagen(canvas: HTMLCanvasElement, nombre: string) {
  const a = document.createElement('a')
  a.href = canvas.toDataURL('image/png')
  a.download = nombre
  a.click()
}
