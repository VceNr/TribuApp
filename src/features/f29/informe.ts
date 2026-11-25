import { dinero, type Encabezado, type Fila, type Proyeccion, type Resultado } from './calculos'
import type { Asociado } from './rcv'

/** Informe de la proyección como imagen, con el diseño del sistema original. */

const AZUL = '#32508C'
const ROSADO = '#F2D9D0'
const CLARO = '#F2F2F2'
const GRIS = '#8C8C8C'
const TINTA = '#27364D'
const LINEA = '#DDE4ED'

interface Estilo {
  tam?: number
  color?: string
  negrita?: boolean
  alinear?: CanvasTextAlign
}

function texto(c: CanvasRenderingContext2D, t: string, x: number, y: number, e: Estilo = {}) {
  c.font = `${e.negrita ? '700 ' : ''}${e.tam ?? 15}px "Segoe UI", Arial`
  c.fillStyle = e.color ?? TINTA
  c.textAlign = e.alinear ?? 'left'
  c.fillText(t, x, y)
}

function caja(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, relleno: string, borde?: string) {
  c.beginPath()
  c.roundRect(x, y, w, h, 8)
  c.fillStyle = relleno
  c.fill()
  if (borde) {
    c.strokeStyle = borde
    c.lineWidth = 1
    c.stroke()
  }
}

function envolver(c: CanvasRenderingContext2D, t: string, ancho: number): string[] {
  const lineas: string[] = []
  let linea = ''
  for (const palabra of t.split(/\s+/)) {
    const prueba = linea ? `${linea} ${palabra}` : palabra
    if (c.measureText(prueba).width > ancho && linea) {
      lineas.push(linea)
      linea = palabra
    } else linea = prueba
  }
  if (linea) lineas.push(linea)
  return lineas
}

/** Si no hay detalle por razón social (sin CSV), se muestran las filas de la planilla. */
function asociados(lista: Asociado[], filas: Fila[]): Asociado[] {
  if (lista.length) return lista
  return filas.filter((f) => f.total !== 0).map((f) => ({ nombre: f.etiqueta, docs: 0, neto: f.neto, iva: f.iva, total: f.total }))
}

const MAX_FILAS = 14
const ALTO_FILA = 34

function tabla(c: CanvasRenderingContext2D, x: number, y: number, w: number, titulo: string, columnas: string[], filas: Asociado[], pie: string) {
  const anchos = [0.49, 0.09, 0.14, 0.14, 0.14]
  const fila = (valores: string[], yy: number, e: Estilo) => {
    let cx = x
    valores.forEach((v, i) => {
      const cw = w * anchos[i]
      let visible = v
      if (i === 0) {
        c.font = `${e.negrita ? '700 ' : ''}15px "Segoe UI", Arial`
        while (c.measureText(visible).width > cw - 18 && visible.length > 4) visible = visible.slice(0, -2) + '…'
      }
      texto(c, visible, i === 0 ? cx + 10 : cx + cw - 10, yy + 22, { ...e, alinear: i === 0 ? 'left' : 'right' })
      cx += cw
    })
  }

  texto(c, titulo, x, y + 27, { tam: 22, color: AZUL, negrita: true })
  y += 43
  c.fillStyle = '#EDF2F8'
  c.fillRect(x, y, w, ALTO_FILA)
  fila(columnas, y, { color: AZUL, negrita: true })
  y += ALTO_FILA

  for (const f of filas.slice(0, MAX_FILAS)) {
    c.strokeStyle = LINEA
    c.beginPath()
    c.moveTo(x, y + ALTO_FILA)
    c.lineTo(x + w, y + ALTO_FILA)
    c.stroke()
    fila([f.nombre, f.docs ? String(f.docs) : '—', dinero(f.neto), dinero(f.iva), dinero(f.total)], y, {})
    y += ALTO_FILA
  }
  if (filas.length > MAX_FILAS) {
    texto(c, `+ ${filas.length - MAX_FILAS} asociados adicionales`, x + 10, y + 22, { tam: 14, color: GRIS })
    y += ALTO_FILA
  }
  const t = filas.reduce((s, f) => ({ docs: s.docs + f.docs, neto: s.neto + f.neto, iva: s.iva + f.iva, total: s.total + f.total }), { docs: 0, neto: 0, iva: 0, total: 0 })
  c.fillStyle = ROSADO
  c.fillRect(x, y, w, ALTO_FILA + 2)
  fila([pie, t.docs ? String(t.docs) : '—', dinero(t.neto), dinero(t.iva), dinero(t.total)], y, { color: AZUL, negrita: true })
  return y + ALTO_FILA + 2
}

export function imagenInforme(e: Encabezado, p: Proyeccion, r: Resultado): HTMLCanvasElement {
  const ventas = asociados(p.ventasAsociadas, p.ventas)
  const compras = asociados(p.comprasAsociadas, p.compras)
  const otras: [string, number][] = [
    ['IVA retenido por pagar', r.valor.ivaRetenido],
    ['Impuesto único', p.manual.imptoUnico],
    ['3% PTMO. solidario rem.', p.manual.ptmoRem],
    ['3% PTMO. solidario hon.', p.manual.ptmoHon],
    ['Retención 15,25%', p.manual.retencion1525],
    ['P.P.M', r.valor.ppm],
    ['Cotizaciones aprox.', p.manual.cotizaciones],
    ['Honorarios', r.valor.honorarios],
    ['Cuota convenio', r.valor.cuotaConvenio],
  ]
  const iva: [string, number][] = [
    ['IVA débito por ventas', r.ivaDebito],
    ['IVA crédito por compras', r.totalCompras.iva + p.manual.importacion],
    ['Remanente mes anterior', p.manual.remanenteAnterior],
    [r.esRemanente ? 'Remanente estimado' : 'IVA estimado a pagar', Math.abs(r.impuesto)],
  ]

  const ancho = 1400
  const margen = 70
  const w = ancho - margen * 2
  const filasTabla = (n: number) => Math.min(n, MAX_FILAS) + (n > MAX_FILAS ? 1 : 0)
  const alto = 1300 + (otras.length + 1) * ALTO_FILA + (filasTabla(ventas.length) + filasTabla(compras.length)) * ALTO_FILA

  const lienzo = document.createElement('canvas')
  lienzo.width = ancho
  lienzo.height = alto
  const c = lienzo.getContext('2d')!
  c.fillStyle = '#fff'
  c.fillRect(0, 0, ancho, alto)
  let y = 45

  caja(c, margen, y, w, 125, AZUL)
  texto(c, 'TRIBUTEK | INFORME PROYECCION MENSUAL F29', ancho / 2, y + 50, { tam: 31, color: '#fff', negrita: true, alinear: 'center' })
  texto(c, `Período: ${e.mes} ${e.anio}`, ancho / 2, y + 88, { tam: 18, color: '#fff', alinear: 'center' })
  y += 150

  texto(c, e.razon, margen + 10, y + 35, { tam: 34, color: AZUL, negrita: true })
  texto(c, `RUT: ${e.rut}`, margen + 10, y + 67, { tam: 17, color: GRIS })
  texto(c, 'REPORTE F29', ancho - margen - 10, y + 31, { tam: 18, color: AZUL, negrita: true, alinear: 'right' })
  texto(c, `${e.mes} ${e.anio}`, ancho - margen - 10, y + 61, { tam: 16, color: GRIS, alinear: 'right' })
  y += 95

  caja(c, margen, y, w, 112, CLARO, LINEA)
  texto(c, 'RESUMEN PARA EL CLIENTE', margen + 20, y + 29, { tam: 18, color: AZUL, negrita: true })
  c.font = '16px "Segoe UI", Arial'
  envolver(c, 'Estimado cliente: adjuntamos el resumen mensual preparado con los registros disponibles de compras, ventas y obligaciones asociadas al Formulario 29 del período informado.', w - 40)
    .slice(0, 3)
    .forEach((l, i) => texto(c, l, margen + 20, y + 58 + i * 22, { tam: 16 }))
  y += 132

  const izq = 470
  const der = w - izq - 18
  caja(c, margen, y, izq, 125, ROSADO)
  texto(c, r.esRemanente ? 'REMANENTE ESTIMADO' : 'TOTAL ESTIMADO A PAGAR', margen + izq / 2, y + 42, { tam: 18, color: AZUL, negrita: true, alinear: 'center' })
  texto(c, dinero(r.esRemanente ? Math.abs(r.impuesto) : r.total), margen + izq / 2, y + 87, { tam: 34, color: AZUL, negrita: true, alinear: 'center' })
  caja(c, margen + izq + 18, y, der, 125, CLARO, LINEA)
  texto(c, 'RECOMENDACIÓN TRIBUTEK', margen + izq + 36, y + 31, { tam: 18, color: AZUL, negrita: true })
  c.font = '15px "Segoe UI", Arial'
  envolver(
    c,
    r.esRemanente
      ? `El crédito fiscal de compras supera al débito fiscal de ventas. Remanente estimado: ${dinero(Math.abs(r.impuesto))}.`
      : `Compras con factura aproximadas recomendadas: ${dinero(r.recomendado)}. Referencia orientativa para aumentar crédito fiscal antes del cierre.`,
    der - 36,
  )
    .slice(0, 3)
    .forEach((l, i) => texto(c, l, margen + izq + 36, y + 60 + i * 21))
  y += 150

  texto(c, 'CÓMO SE COMPONE EL RESULTADO', margen, y + 25, { tam: 22, color: AZUL, negrita: true })
  c.fillStyle = AZUL
  c.fillRect(margen, y + 37, w, 2)
  y += 55

  const col = (w - 18) / 2
  const x2 = margen + col + 18
  const altoCaja = 38 + (otras.length + 1) * ALTO_FILA + 4
  caja(c, margen, y, col, altoCaja, '#fff', LINEA)
  caja(c, x2, y, col, altoCaja, '#fff', LINEA)
  c.fillStyle = '#E8EEF6'
  c.fillRect(margen, y, col, 38)
  c.fillRect(x2, y, col, 38)
  texto(c, 'IVA DEL PERÍODO', margen + 14, y + 25, { tam: 16, color: AZUL, negrita: true })
  texto(c, 'OTRAS OBLIGACIONES', x2 + 14, y + 25, { tam: 16, color: AZUL, negrita: true })
  iva.forEach(([nombre, valor], i) => {
    const yy = y + 38 + i * ALTO_FILA
    const ultima = i === iva.length - 1
    if (ultima) {
      c.fillStyle = ROSADO
      c.fillRect(margen, yy, col, ALTO_FILA)
    }
    texto(c, nombre, margen + 14, yy + 22, { tam: 14, negrita: ultima })
    texto(c, dinero(valor), margen + col - 14, yy + 22, { tam: 14, color: AZUL, negrita: ultima, alinear: 'right' })
  })
  otras.forEach(([nombre, valor], i) => {
    const yy = y + 38 + i * ALTO_FILA
    texto(c, nombre, x2 + 14, yy + 22, { tam: 14 })
    texto(c, dinero(valor), ancho - margen - 14, yy + 22, { tam: 14, color: AZUL, negrita: valor !== 0, alinear: 'right' })
  })
  const yTotal = y + 38 + otras.length * ALTO_FILA
  c.fillStyle = '#E8EEF6'
  c.fillRect(x2, yTotal, col, ALTO_FILA)
  texto(c, 'TOTAL OTRAS OBLIGACIONES', x2 + 14, yTotal + 22, { tam: 14, color: AZUL, negrita: true })
  texto(c, dinero(otras.reduce((s, [, v]) => s + v, 0)), ancho - margen - 14, yTotal + 22, { tam: 14, color: AZUL, negrita: true, alinear: 'right' })
  y += altoCaja + 25

  y = tabla(c, margen, y, w, 'VENTAS ASOCIADAS', ['Cliente / Receptor', 'Docs.', 'Neto', 'IVA', 'Total'], ventas, 'TOTAL VENTAS') + 20
  y = tabla(c, margen, y, w, 'COMPRAS ASOCIADAS', ['Proveedor', 'Docs.', 'Neto', 'IVA', 'Total'], compras, 'TOTAL COMPRAS') + 28

  c.fillStyle = AZUL
  c.fillRect(margen, y, w, 48)
  texto(c, 'TRIBUTEK', margen + 18, y + 30, { tam: 13, color: '#fff', negrita: true })
  texto(c, 'INFORMACIÓN CONFIDENCIAL | USO EXCLUSIVO DEL CLIENTE', ancho / 2, y + 30, { tam: 12, color: '#fff', alinear: 'center' })
  texto(c, 'PROYECCIÓN F29', ancho - margen - 18, y + 30, { tam: 12, color: '#fff', alinear: 'right' })

  const recortado = document.createElement('canvas')
  recortado.width = ancho
  recortado.height = Math.min(alto, y + 75)
  recortado.getContext('2d')!.drawImage(lienzo, 0, 0)
  return recortado
}
