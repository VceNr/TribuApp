/**
 * Lectura de los CSV del Registro de Compras y Ventas (RCV) del SII.
 * Las columnas se ubican por el nombre del encabezado; si no aparece, se usa la
 * posición del formato vigente como respaldo. Los montos se toman tal como los
 * informa el SII: nunca se recalcula el IVA a partir del neto.
 */

export type TipoRcv = 'VENTAS' | 'COMPRAS'
export type ClaveFila = 'comprobante' | 'boleta' | 'factura' | 'exenta' | 'fcompra' | 'nc' | 'nd'

export interface Montos {
  exento: number
  neto: number
  iva: number
  total: number
}

export interface Asociado {
  nombre: string
  docs: number
  neto: number
  iva: number
  total: number
}

export interface ResultadoRcv {
  tipo: TipoRcv
  filas: Partial<Record<ClaveFila, Montos>>
  asociados: Asociado[]
  /** Solo COMPRAS: IVA retenido en facturas de compra (46) que la empresa debe enterar. */
  ivaRetenido: number
  documentos: number
  avisos: string[]
}

/** Código de documento tributario → fila de la planilla. 33 y 46 van siempre separados. */
const CLASE: Record<number, ClaveFila> = {
  30: 'factura',
  33: 'factura',
  32: 'exenta',
  34: 'exenta',
  110: 'exenta',
  35: 'boleta',
  38: 'boleta',
  39: 'boleta',
  41: 'boleta',
  48: 'comprobante',
  45: 'fcompra',
  46: 'fcompra',
  55: 'nd',
  56: 'nd',
  111: 'nd',
  60: 'nc',
  61: 'nc',
  112: 'nc',
}
const FILAS_DE: Record<TipoRcv, ClaveFila[]> = {
  VENTAS: ['comprobante', 'boleta', 'factura', 'exenta', 'fcompra', 'nc', 'nd'],
  COMPRAS: ['factura', 'fcompra', 'nc', 'nd', 'exenta'],
}

// ---------------------------------------------------------------------------
// Texto → matriz
// ---------------------------------------------------------------------------

/** Los CSV del SII vienen en UTF-8 o en Windows-1252. */
export async function leerTexto(archivo: Blob): Promise<string> {
  const datos = await archivo.arrayBuffer()
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(datos)
  } catch {
    return new TextDecoder('windows-1252').decode(datos)
  }
}

function partirLinea(linea: string, separador: string): string[] {
  const salida: string[] = []
  let actual = ''
  let entreComillas = false
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i]
    if (c === '"') {
      if (entreComillas && linea[i + 1] === '"') {
        actual += '"'
        i++
      } else entreComillas = !entreComillas
    } else if (c === separador && !entreComillas) {
      salida.push(actual)
      actual = ''
    } else actual += c
  }
  salida.push(actual)
  return salida
}

export function parsearCsv(texto: string): string[][] {
  const lineas = texto
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((l) => l.trim() !== '')
  if (!lineas.length) return []
  const separador = lineas[0].split(';').length >= lineas[0].split(',').length ? ';' : ','
  return lineas.map((l) => partirLinea(l, separador))
}

/** Acepta "1234567", "1.234.567", "1.234.567,89" y "1234,5". */
export function numeroCsv(valor: unknown): number {
  let s = String(valor ?? '')
    .trim()
    .replace(/^"|"$/g, '')
    .replace(/\s/g, '')
  if (!s) return 0
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.')
  else if (s.includes(',')) s = s.replace(',', '.')
  else {
    const partes = s.split('.')
    if (partes.length > 2 || (partes.length === 2 && partes[1].length === 3)) s = partes.join('')
  }
  const n = Number(s)
  return Number.isFinite(n) ? n : 0
}

const normalizar = (v: string) =>
  v
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()

// ---------------------------------------------------------------------------
// Identificación del archivo
// ---------------------------------------------------------------------------

export function detectarTipo(nombre: string, filas: string[][]): TipoRcv | null {
  const encabezados = (filas[0] ?? []).map(normalizar)
  if (encabezados.includes('RUT CLIENTE')) return 'VENTAS'
  if (encabezados.includes('RUT PROVEEDOR')) return 'COMPRAS'
  const n = nombre.toUpperCase()
  if (n.includes('VENTA')) return 'VENTAS'
  if (n.includes('COMPRA')) return 'COMPRAS'
  return null
}

/** Cuerpo del RUT (sin dígito verificador) presente en el nombre del archivo. */
export function rutEnNombre(nombre: string): string {
  const m = nombre.toUpperCase().match(/(?:^|[^0-9])([0-9]{7,8})(?:-[0-9K])?(?=[^0-9]|$)/)
  return m ? m[1] : ''
}

/** Período AAAAMM presente en el nombre del archivo. */
export function periodoEnNombre(nombre: string): string {
  const m = nombre.match(/(?:^|[^0-9])(20[0-9]{2}(?:0[1-9]|1[0-2]))(?:[^0-9]|$)/)
  return m ? m[1] : ''
}

// ---------------------------------------------------------------------------
// Clasificación
// ---------------------------------------------------------------------------

const pesos = (n: number) => `$${Math.round(n).toLocaleString('es-CL')}`

export function procesarRcv(tipo: TipoRcv, filas: string[][]): ResultadoRcv {
  const encabezados = (filas[0] ?? []).map(normalizar)
  /** Índice de la columna por nombre exacto; si no existe, la posición conocida (o -1). */
  const col = (nombre: string, respaldo: number) => {
    const i = encabezados.indexOf(normalizar(nombre))
    return i >= 0 ? i : respaldo
  }
  const hay = (nombre: string) => encabezados.includes(normalizar(nombre))

  const esVenta = tipo === 'VENTAS'
  const c = esVenta
    ? {
        razon: col('Razon Social', 4),
        exento: col('Monto Exento', 10),
        neto: col('Monto Neto', 11),
        iva: col('Monto IVA', 12),
        total: col('Monto total', 13),
        retTotal: col('IVA Retenido Total', 14),
        retParcial: col('IVA Retenido Parcial', 15),
        noRetenido: col('IVA no retenido', 16),
        sobreFc: col('NCE o NDE sobre Fact. de Compra', 39),
        ivaNoRec: -1,
        usoComun: -1,
      }
    : {
        razon: col('Razon Social', 4),
        exento: col('Monto Exento', 9),
        neto: col('Monto Neto', 10),
        iva: col('Monto IVA Recuperable', 11),
        total: col('Monto Total', 14),
        retTotal: -1,
        retParcial: -1,
        noRetenido: col('IVA No Retenido', 19),
        sobreFc: col('NCE o NDE sobre Fact. de Compra', 23),
        ivaNoRec: col('Monto Iva No Recuperable', 12),
        usoComun: col('IVA uso Comun', 17),
      }
  const hayNoRetenido = hay('IVA No Retenido')

  const r: ResultadoRcv = { tipo, filas: {}, asociados: [], ivaRetenido: 0, documentos: 0, avisos: [] }
  const porNombre = new Map<string, Asociado>()
  const noReconocidos = new Map<number, number>()
  const fueraDeTabla = new Map<number, number>()
  let usoComun = 0
  let fcSinDatos = 0
  let fcIncoherentes = 0
  let ajustesSobreFc = 0

  for (const fila of filas.slice(1)) {
    const codigo = Number(String(fila[1] ?? '').replace(/[^0-9]/g, ''))
    if (!codigo) continue
    const clave = CLASE[codigo]
    if (!clave) {
      noReconocidos.set(codigo, (noReconocidos.get(codigo) ?? 0) + 1)
      continue
    }
    if (!FILAS_DE[tipo].includes(clave)) {
      fueraDeTabla.set(codigo, (fueraDeTabla.get(codigo) ?? 0) + 1)
      continue
    }
    const num = (i: number) => (i >= 0 ? numeroCsv(fila[i]) : 0)
    const vacia = (i: number) => i < 0 || String(fila[i] ?? '').trim() === ''
    const signo = clave === 'nc' ? -1 : 1
    const exento = Math.abs(num(c.exento))
    const neto = Math.abs(num(c.neto))
    let iva = Math.abs(num(c.iva))
    const total = Math.abs(num(c.total)) || exento + neto + iva

    const esFc = clave === 'fcompra'
    const ajusteFc = (clave === 'nc' || clave === 'nd') && num(c.sobreFc) !== 0
    if (ajusteFc) ajustesSobreFc++

    if (esVenta && (esFc || ajusteFc)) {
      // A la empresa le retienen: solo el IVA no retenido es débito propio.
      const retenido = Math.abs(num(c.retTotal)) + Math.abs(num(c.retParcial))
      if (iva > 0 && retenido === 0 && num(c.noRetenido) === 0) fcSinDatos++
      if (retenido > iva) fcIncoherentes++
      iva = Math.max(0, iva - retenido)
    }
    if (!esVenta) {
      usoComun += signo * Math.abs(num(c.usoComun))
      if (esFc || ajusteFc) {
        // La empresa emite la factura de compra: retiene el IVA del documento menos lo no retenido.
        const ivaDocumento = iva + Math.abs(num(c.ivaNoRec)) + Math.abs(num(c.usoComun))
        const noRetenido = Math.abs(num(c.noRetenido))
        if (!hayNoRetenido || vacia(c.noRetenido)) fcSinDatos++
        else {
          if (noRetenido > ivaDocumento) fcIncoherentes++
          r.ivaRetenido += signo * Math.max(0, ivaDocumento - noRetenido)
        }
      }
    }

    const previo = r.filas[clave] ?? { exento: 0, neto: 0, iva: 0, total: 0 }
    r.filas[clave] = {
      exento: previo.exento + signo * exento,
      neto: previo.neto + signo * neto,
      iva: previo.iva + signo * iva,
      total: previo.total + signo * total,
    }
    r.documentos++

    const nombre =
      String(fila[c.razon] ?? '').trim() || (esVenta ? 'BOLETAS / CONSUMIDOR FINAL' : 'PROVEEDOR SIN NOMBRE')
    const a = porNombre.get(nombre.toUpperCase()) ?? { nombre, docs: 0, neto: 0, iva: 0, total: 0 }
    a.docs++
    a.neto += signo * neto
    a.iva += signo * iva
    a.total += signo * total
    porNombre.set(nombre.toUpperCase(), a)
  }

  r.ivaRetenido = Math.max(0, r.ivaRetenido)
  r.asociados = [...porNombre.values()].sort((a, b) => Math.abs(b.total) - Math.abs(a.total))

  const lista = (m: Map<number, number>) => [...m].map(([cod, n]) => `${cod} (${n})`).join(', ')
  const registro = esVenta ? 'ventas' : 'compras'
  if (noReconocidos.size)
    r.avisos.push(`Registro de ${registro}: documentos con código no reconocido que no se sumaron: ${lista(noReconocidos)}. Ingrésalos a mano si corresponde.`)
  if (fueraDeTabla.size)
    r.avisos.push(`Registro de ${registro}: documentos sin fila en la planilla que no se sumaron: ${lista(fueraDeTabla)}.`)
  if (fcSinDatos)
    r.avisos.push(
      esVenta
        ? `Ventas: ${fcSinDatos} factura(s) de compra (46) sin datos de retención en el CSV. Se dejó todo su IVA como débito: revisa a mano.`
        : `Compras: ${fcSinDatos} factura(s) de compra (46) sin la columna «IVA No Retenido». No se pudo determinar la retención: ingresa a mano el IVA retenido por pagar.`,
    )
  if (fcIncoherentes)
    r.avisos.push(`Registro de ${registro}: ${fcIncoherentes} factura(s) de compra con retención mayor que su IVA. Revisa a mano.`)
  if (ajustesSobreFc)
    r.avisos.push(`Registro de ${registro}: ${ajustesSobreFc} nota(s) de crédito o débito sobre facturas de compra ajustaron la retención. Verifica el resultado.`)
  if (usoComun)
    r.avisos.push(`Compras: IVA de uso común por ${pesos(usoComun)} no incluido en el crédito fiscal. Aplica la proporcionalidad a mano.`)
  return r
}

// ---------------------------------------------------------------------------
// Selección automática de archivos en la carpeta RCV
// ---------------------------------------------------------------------------

export interface ArchivoEnCarpeta {
  nombre: string
  /** Fecha de modificación (milisegundos). */
  modificado: number
}

/** Registro de compras del SII: solo «REGISTRO» suma crédito fiscal. */
function clasePorNombre(nombre: string): 'VENTAS' | 'COMPRAS' | 'COMPRAS_OTRO' | null {
  const n = nombre.toUpperCase()
  if (n.includes('VENTA')) return 'VENTAS'
  if (!n.includes('COMPRA')) return null
  return /PENDIENTE|NO_INCLUIR|RECLAMADO/.test(n) ? 'COMPRAS_OTRO' : 'COMPRAS'
}

/**
 * Elige los CSV de una empresa y período: solo archivos cuyo nombre trae el
 * mismo RUT y el mismo período. Si hay duplicados, usa el más reciente y lo
 * informa. Avisa qué archivo falta.
 */
export function elegirArchivosRcv(archivos: ArchivoEnCarpeta[], rut: string, periodo: { anio: number; mes: number }) {
  const cuerpo = rut.replace(/[^0-9kK]/g, '').slice(0, -1)
  const clave = `${periodo.anio}${String(periodo.mes).padStart(2, '0')}`
  const candidatos = archivos.filter(
    (a) => a.nombre.toLowerCase().endsWith('.csv') && rutEnNombre(a.nombre) === cuerpo && periodoEnNombre(a.nombre) === clave,
  )
  const elegidos: string[] = []
  const avisos: string[] = []
  for (const [tipo, texto] of [
    ['VENTAS', 'ventas'],
    ['COMPRAS', 'compras (registro)'],
  ] as const) {
    const delTipo = candidatos.filter((a) => clasePorNombre(a.nombre) === tipo).sort((a, b) => b.modificado - a.modificado)
    if (!delTipo.length) {
      avisos.push(
        `No se encontró el archivo de ${texto} del período: RCV_${tipo === 'VENTAS' ? 'VENTA' : 'COMPRA_REGISTRO'}_${rut}_${clave}.csv`,
      )
      continue
    }
    elegidos.push(delTipo[0].nombre)
    if (delTipo.length > 1)
      avisos.push(`Hay ${delTipo.length} archivos de ${texto}; se usó el más reciente: ${delTipo[0].nombre}. Se omitió: ${delTipo.slice(1).map((a) => a.nombre).join(', ')}.`)
  }
  const otros = candidatos.filter((a) => clasePorNombre(a.nombre) === 'COMPRAS_OTRO')
  if (otros.length)
    avisos.push(`No se usaron (no son el registro de compras): ${otros.map((a) => a.nombre).join(', ')}.`)
  return { elegidos, avisos }
}
