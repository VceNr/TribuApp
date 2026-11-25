import type { Asociado, ClaveFila, Montos, ResultadoRcv } from './rcv'

/**
 * Motor de la Proyección mensual F29. Funciones puras: el resultado se calcula
 * siempre desde las casillas, así cualquier edición recalcula todo.
 */

export interface Fila extends Montos {
  clave: ClaveFila
  etiqueta: string
}

export const FILAS_VENTAS: [ClaveFila, string][] = [
  ['comprobante', 'COMPROBANTE ELECTRÓNICO'],
  ['boleta', 'BOLETA ELECTRÓNICA'],
  ['factura', 'FACTURA ELECTRÓNICA (33)'],
  ['exenta', 'FACTURA EXENTA (34)'],
  ['fcompra', 'FACTURA DE COMPRA ELECTRÓNICA (46)'],
  ['nc', 'NOTA DE CRÉDITOS EMITIDAS'],
  ['nd', 'NOTA DE DÉBITO EMITIDAS'],
]
export const FILAS_COMPRAS: [ClaveFila, string][] = [
  ['factura', 'FACTURAS RECIBIDAS (33)'],
  ['fcompra', 'FACTURA DE COMPRA ELECTRÓNICA (46)'],
  ['nc', 'NOTA DE CRÉDITOS RECIBIDA'],
  ['nd', 'NOTA DE DÉBITO RECIBIDA'],
  ['exenta', 'FACTURAS EXENTAS'],
]

/** Casillas que solo se digitan. */
export const CAMPOS_MANUALES = [
  'importacion',
  'remanenteAnterior',
  'imptoUnico',
  'ptmoRem',
  'ptmoHon',
  'retencion1525',
  'cotizaciones',
] as const
export type CampoManual = (typeof CAMPOS_MANUALES)[number]

/** Casillas con valor calculado o sugerido, que se pueden reemplazar a mano. */
export type CampoAuto = 'ivaRetenido' | 'basePpm' | 'ppm' | 'honorarios' | 'cuotaConvenio'

export interface Proyeccion {
  ventas: Fila[]
  compras: Fila[]
  manual: Record<CampoManual, number>
  /** Valores puestos a mano sobre una casilla calculada. Reemplazan, nunca se suman. */
  ajustes: Partial<Record<CampoAuto, number>>
  /** Valores de origen: retención leída del CSV, honorarios y cuota desde Obligaciones. */
  sugeridos: { ivaRetenido: number; honorarios: number; cuotaConvenio: number }
  /** Tasa de PPM en porcentaje (0,3 = 0,3 %). */
  tasaPpm: number
  ventasAsociadas: Asociado[]
  comprasAsociadas: Asociado[]
  avisos: string[]
  archivos: string[]
  procesada: boolean
}

const filas = (def: [ClaveFila, string][]): Fila[] =>
  def.map(([clave, etiqueta]) => ({ clave, etiqueta, exento: 0, neto: 0, iva: 0, total: 0 }))

export function nuevaProyeccion(o: { honorarios: number; cuotaConvenio: number; tasaPpm: number }): Proyeccion {
  return {
    ventas: filas(FILAS_VENTAS),
    compras: filas(FILAS_COMPRAS),
    manual: { importacion: 0, remanenteAnterior: 0, imptoUnico: 0, ptmoRem: 0, ptmoHon: 0, retencion1525: 0, cotizaciones: 0 },
    ajustes: {},
    sugeridos: { ivaRetenido: 0, honorarios: o.honorarios, cuotaConvenio: o.cuotaConvenio },
    tasaPpm: o.tasaPpm,
    ventasAsociadas: [],
    comprasAsociadas: [],
    avisos: [],
    archivos: [],
    procesada: false,
  }
}

export function sumar(fs: Montos[]): Montos {
  return fs.reduce<Montos>(
    (s, f) => ({ exento: s.exento + f.exento, neto: s.neto + f.neto, iva: s.iva + f.iva, total: s.total + f.total }),
    { exento: 0, neto: 0, iva: 0, total: 0 },
  )
}

export function calcular(p: Proyeccion) {
  const totalVentas = sumar(p.ventas)
  const totalCompras = sumar(p.compras)
  const m = p.manual

  // Las notas de crédito ya vienen en negativo y las de débito en positivo.
  const ivaDebito = totalVentas.iva
  // El IVA de la factura de compra (46) cuenta una sola vez, en su fila de compras.
  const ivaCredito = totalCompras.iva + m.importacion + m.remanenteAnterior
  const impuesto = ivaDebito - ivaCredito
  const esRemanente = impuesto < 0
  const recomendado = impuesto > 0 ? impuesto / 0.19 : 0

  // PPM: ingresos del período sin IVA, afectos y exentos, netos de notas de crédito.
  const basePpmCalculada = Math.max(0, totalVentas.neto + totalVentas.exento)
  const basePpm = p.ajustes.basePpm ?? basePpmCalculada
  const ppmCalculado = Math.round((basePpm * p.tasaPpm) / 100)

  const calculado: Record<CampoAuto, number> = {
    ivaRetenido: p.sugeridos.ivaRetenido,
    basePpm: basePpmCalculada,
    ppm: ppmCalculado,
    honorarios: p.sugeridos.honorarios,
    cuotaConvenio: p.sugeridos.cuotaConvenio,
  }
  const valor = { ...calculado, ...p.ajustes } as Record<CampoAuto, number>

  // Solo el impuesto positivo entra al pago; la retención se entera aunque haya remanente.
  const imptoAPagar =
    Math.max(impuesto, 0) + valor.ivaRetenido + m.imptoUnico + m.ptmoRem + m.ptmoHon + m.retencion1525 + valor.ppm
  // La cuota de convenio suma al total general, nunca al impuesto del F29.
  const total = imptoAPagar + m.cotizaciones + valor.honorarios + valor.cuotaConvenio

  return { totalVentas, totalCompras, ivaDebito, ivaCredito, impuesto, esRemanente, recomendado, calculado, valor, imptoAPagar, total }
}
export type Resultado = ReturnType<typeof calcular>

// ---------------------------------------------------------------------------
// Edición
// ---------------------------------------------------------------------------

export type Tabla = 'ventas' | 'compras'

/**
 * Cambia una casilla. Al editar exento, neto o IVA el total se mueve en la misma
 * diferencia (así conserva otros impuestos incluidos); el total también se edita solo.
 */
/**
 * Filas afectas a IVA: al digitar su neto, el IVA se calcula al 19 %. No incluye
 * la factura exenta (no genera IVA) ni la factura de compra (46), cuyo IVA
 * depende de la retención y se conserva tal como venga.
 */
export const FILAS_CON_IVA_AUTOMATICO: ClaveFila[] = ['comprobante', 'boleta', 'factura', 'nc', 'nd']
export const ivaAutomatico = (clave: ClaveFila) => FILAS_CON_IVA_AUTOMATICO.includes(clave)

export function editarFila(p: Proyeccion, tabla: Tabla, clave: ClaveFila, campo: keyof Montos, valor: number): Proyeccion {
  return {
    ...p,
    [tabla]: p[tabla].map((f) => {
      if (f.clave !== clave) return f
      if (campo === 'total') return { ...f, total: valor }
      const nueva = { ...f, [campo]: valor }
      // Un neto digitado a mano recalcula su IVA. El IVA importado del CSV solo
      // cambia si se modifica el neto de esa fila.
      if (campo === 'neto' && ivaAutomatico(clave)) nueva.iva = Math.round(valor * 0.19)
      // El total acompaña las diferencias, así conserva otros impuestos incluidos.
      nueva.total = f.total + (nueva.exento - f.exento) + (nueva.neto - f.neto) + (nueva.iva - f.iva)
      return nueva
    }),
  }
}

export const ivaSugerido = (f: Montos) => Math.round(f.neto * 0.19)

/** Aplica la sugerencia de IVA al 19 % sobre el neto de una fila. */
export function aplicarIvaSugerido(p: Proyeccion, tabla: Tabla, clave: ClaveFila): Proyeccion {
  const f = p[tabla].find((x) => x.clave === clave)
  return f ? editarFila(p, tabla, clave, 'iva', ivaSugerido(f)) : p
}

export function ajustar(p: Proyeccion, campo: CampoAuto, valor: number | null): Proyeccion {
  const ajustes = { ...p.ajustes }
  if (valor === null) delete ajustes[campo]
  else ajustes[campo] = valor
  return { ...p, ajustes }
}

/**
 * Carga los CSV leídos. Cada registro reemplaza su tabla completa, salvo el
 * comprobante electrónico digitado a mano cuando el CSV no trae ese documento.
 */
export function aplicarRcv(p: Proyeccion, resultados: ResultadoRcv[], archivos: string[]): Proyeccion {
  let nueva = { ...p }
  for (const tipo of ['VENTAS', 'COMPRAS'] as const) {
    const delTipo = resultados.filter((r) => r.tipo === tipo)
    if (!delTipo.length) continue
    const tabla: Tabla = tipo === 'VENTAS' ? 'ventas' : 'compras'
    nueva = {
      ...nueva,
      [tabla]: nueva[tabla].map((f) => {
        const partes = delTipo.map((r) => r.filas[f.clave]).filter((x): x is Montos => !!x)
        if (!partes.length && f.clave === 'comprobante') return f
        return { ...f, ...sumar(partes) }
      }),
    }
    const asociados = unirAsociados(delTipo.flatMap((r) => r.asociados))
    if (tipo === 'VENTAS') nueva.ventasAsociadas = asociados
    else {
      nueva.comprasAsociadas = asociados
      // La retención del CSV reemplaza cualquier valor anterior: no se duplica con uno digitado.
      nueva.sugeridos = { ...nueva.sugeridos, ivaRetenido: delTipo.reduce((s, r) => s + r.ivaRetenido, 0) }
      nueva = ajustar(nueva, 'ivaRetenido', null)
    }
  }
  return {
    ...nueva,
    avisos: resultados.flatMap((r) => r.avisos),
    archivos,
    procesada: true,
  }
}

function unirAsociados(lista: Asociado[]): Asociado[] {
  const m = new Map<string, Asociado>()
  for (const a of lista) {
    const k = a.nombre.toUpperCase()
    const previo = m.get(k) ?? { nombre: a.nombre, docs: 0, neto: 0, iva: 0, total: 0 }
    m.set(k, { nombre: previo.nombre, docs: previo.docs + a.docs, neto: previo.neto + a.neto, iva: previo.iva + a.iva, total: previo.total + a.total })
  }
  return [...m.values()].sort((a, b) => Math.abs(b.total) - Math.abs(a.total))
}

// ---------------------------------------------------------------------------
// Textos
// ---------------------------------------------------------------------------

export const dinero = (n: number) => '$ ' + Math.round(n || 0).toLocaleString('es-CL')

/** Mensaje al cliente: textos del sistema original. */
export function mensajeCliente(r: Resultado): string {
  if (r.esRemanente) {
    const remanente = dinero(Math.abs(r.impuesto))
    return `*Buenas tardes, estimado cliente:*

Adjunto esta planilla con una estimación tributaria basada en la información registrada hasta la fecha.
Como el mes aún no ha finalizado, el resultado puede variar según los documentos que se registren hasta el cierre.

*Resultado: remanente de crédito fiscal a favor*
${remanente}

*Información sobre el remanente*
El crédito fiscal de compras supera al débito fiscal de ventas, por lo que no se genera IVA a pagar por este concepto.

*Monto estimado del remanente:*
${remanente}

_Este monto es solo una referencia y puede modificarse según las ventas y compras que se registren hasta el cierre del mes_`
  }
  return `*Buenas tardes, estimado cliente:*

Adjunto este informe con una estimación tributaria basada en la información registrada hasta la fecha.
Como el mes aún no ha finalizado, el resultado puede variar según los documentos que se registren hasta el cierre.

*Valor aproximado a pagar el próximo mes:*
${dinero(r.total)}

*Recomendación para disminuir el impuesto a pagar*
Si desean reducir el monto estimado del impuesto, pueden aumentar su crédito fiscal realizando compras con factura.

*Monto aproximado de compras con factura recomendado:*
${dinero(r.recomendado)}

_Este monto es solo una referencia y puede modificarse según las ventas y compras que se registren hasta el cierre del mes._`
}

export interface Encabezado {
  razon: string
  rut: string
  mes: string
  anio: number
}

export function resumenTexto(e: Encabezado, p: Proyeccion, r: Resultado): string {
  const resultado = r.esRemanente
    ? `Remanente estimado: ${dinero(Math.abs(r.impuesto))}`
    : `IVA estimado a pagar: ${dinero(r.impuesto)}`
  return `TRIBUTEK | PROYECCIÓN MENSUAL F29
${e.razon}
RUT ${e.rut}
Período: ${e.mes} ${e.anio}

VENTAS
Neto: ${dinero(r.totalVentas.neto)}
IVA: ${dinero(r.totalVentas.iva)}
Total: ${dinero(r.totalVentas.total)}

COMPRAS
Neto: ${dinero(r.totalCompras.neto)}
IVA: ${dinero(r.totalCompras.iva)}
Total: ${dinero(r.totalCompras.total)}

${resultado}
IVA retenido por pagar: ${dinero(r.valor.ivaRetenido)}
PPM: ${dinero(r.valor.ppm)}
Honorarios: ${dinero(r.valor.honorarios)}
Cotizaciones aprox.: ${dinero(p.manual.cotizaciones)}
Cuota convenio: ${dinero(r.valor.cuotaConvenio)}
Total estimado: ${dinero(r.total)}`
}

/** "1.234.567", "$ 1.234", "-500" → número. */
export function leerMonto(texto: string): number {
  const n = Number(texto.trim().replace(/[$\s.]/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}
