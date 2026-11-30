import type { Cargo, Convenio, Datos, Empresa, EstadoObligacion, Obligacion } from '../../types/datos'

/** Obligación nueva de un mes: cobro «No enviado» y F29 «Pendiente». */
export function nuevaObligacion(id: string, empresaId: string, p: { anio: number; mes: number }): Obligacion {
  return { id, empresa_id: empresaId, anio: p.anio, mes: p.mes, estado: 'no_enviado', f29_estado: 'pendiente', f29_fecha: null, f29_notas: '' }
}

/**
 * Cálculos de Obligaciones. Funciones puras, portadas del sistema original
 * (TRIBUTEK Gestión Contable) con las correcciones acordadas.
 */

export const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

/** Conceptos en el orden en que se cobran dentro de un mes. */
export const CONCEPTOS = [
  'HONORARIOS',
  'IMPUESTOS',
  'FORMALIZACION',
  'MODIFICACION',
  'TERMINO DE GIRO',
  'DECLARACION DE RENTA',
  'RETENCION BOLETAS',
  'COTIZACIONES',
  'POSTERGACION',
  'CONVENIO',
  'COBRANZA',
  'REGULARIZACION',
  'OTRO',
]

const ETIQUETAS: Record<string, string> = {
  HONORARIOS: 'Honorarios',
  IMPUESTOS: 'Impuestos',
  FORMALIZACION: 'Formalización',
  MODIFICACION: 'Modificación',
  'TERMINO DE GIRO': 'Término de giro',
  'DECLARACION DE RENTA': 'Declaración de renta',
  'RETENCION BOLETAS': 'Retención de boletas',
  COTIZACIONES: 'Cotizaciones',
  POSTERGACION: 'Postergación',
  CONVENIO: 'Convenio',
  COBRANZA: 'Cobranza',
  REGULARIZACION: 'Regularización',
  OTRO: 'Otro',
}

/** "FORMALIZACION" → "Formalización" */
export function etiquetaConcepto(concepto: string): string {
  return ETIQUETAS[concepto] ?? concepto.charAt(0) + concepto.slice(1).toLowerCase()
}

export const PAGO_TODO = 'PAGO TODO'

export const MAQUINAS = [
  'Mercado Pago',
  'Transbank',
  'Getnet',
  'SumUp',
  'Redelcom',
  'Klap',
  'Otra',
  'No utiliza máquina',
]

/** Servicios que se registran por empresa, y el concepto de la obligación mensual donde se cobran. */
export const TIPOS_SERVICIO = ['Formalización', 'Modificación', 'Término de giro', 'Operación Renta AT 2027']
export const CONCEPTO_DE_SERVICIO: Record<string, string> = {
  Formalización: 'FORMALIZACION',
  Modificación: 'MODIFICACION',
  'Término de giro': 'TERMINO DE GIRO',
  'Operación Renta AT 2027': 'DECLARACION DE RENTA',
}
/** Concepto de cobro de un tipo de servicio (los no reconocidos van a «Otro»). */
export const conceptoDeServicio = (tipo: string) => CONCEPTO_DE_SERVICIO[tipo] ?? 'OTRO'

/** Tareas del checklist por tipo de servicio. Los tipos sin lista se siguen con un estado general. */
export const CHECKLIST_SERVICIO: Record<string, string[]> = {
  Formalización: [
    'Estatutos',
    'Verificación de representante legal',
    'Inicio de actividades',
    'Clave tributaria',
    'Obtención de e-RUT',
    'Inscripción en Boleta Electrónica',
    'Inscripción en Facturador Electrónico',
    'Modelo de emisión de boletas',
    'Banco',
    'Verificación de actividades',
    'Patente comercial',
  ],
  Modificación: [
    'Confección de documentación',
    'Correo protocolizado',
    'Subir documentación a la plataforma',
    'Firma notario',
    'Modificación ante el SII',
  ],
}

export interface Periodo {
  anio: number
  mes: number
}
export const indicePeriodo = (p: Periodo) => p.anio * 12 + p.mes

/**
 * Mes y año en que la empresa comenzó a contratar los servicios (`fecha_ingreso`).
 * Los honorarios automáticos se generan solo desde ese período. Sin fecha: sin restricción.
 */
export function inicioServicios(e: Pick<Empresa, 'fecha_ingreso'>): Periodo | null {
  const f = e.fecha_ingreso
  if (!f || !/^\d{4}-\d{2}/.test(f)) return null
  return { anio: Number(f.slice(0, 4)), mes: Number(f.slice(5, 7)) }
}

/** El período es anterior al inicio de servicios de la empresa. */
export function antesDelInicio(e: Pick<Empresa, 'fecha_ingreso'>, p: Periodo): boolean {
  const i = inicioServicios(e)
  return !!i && indicePeriodo(p) < indicePeriodo(i)
}

/** Cargos de honorarios registrados en meses anteriores al inicio de servicios. */
export function honorariosAntesDelInicio(
  d: Pick<Datos, 'obligaciones' | 'cargos'>,
  empresaId: string,
  inicio: Periodo,
): (Cargo & Periodo)[] {
  const obs = new Map(
    d.obligaciones
      .filter((o) => o.empresa_id === empresaId && indicePeriodo(o) < indicePeriodo(inicio))
      .map((o) => [o.id, o]),
  )
  return d.cargos
    .filter((c) => c.concepto === 'HONORARIOS' && obs.has(c.obligacion_id))
    .map((c) => ({ ...c, anio: obs.get(c.obligacion_id)!.anio, mes: obs.get(c.obligacion_id)!.mes }))
    .sort((a, b) => indicePeriodo(a) - indicePeriodo(b))
}

/** Período y fecha actuales en hora de Chile, sin depender del reloj UTC. */
export function periodoChile(ahora = new Date()): Periodo {
  const [anio, mes] = hoyChile(ahora).split('-').map(Number)
  return { anio, mes }
}
export function hoyChile(ahora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(ahora)
}

/** Un cargo con su período y lo que los pagos ya cubrieron. */
export interface Linea {
  cargo: Cargo
  anio: number
  mes: number
  pagado: number
  saldo: number
  /** Qué pagos cubrieron este cargo, en el orden en que se aplicaron. */
  aportes?: { pagoId: string; monto: number }[]
}

/**
 * Reparte los pagos de una empresa sobre sus cargos, del más antiguo al más nuevo.
 * "PAGO TODO" cubre cualquier concepto; un pago dirigido solo cubre el suyo.
 */
export function lineasDeEmpresa(
  empresaId: string,
  d: Pick<Datos, 'obligaciones' | 'cargos' | 'pagos'>,
): Linea[] {
  const obs = new Map(d.obligaciones.filter((o) => o.empresa_id === empresaId).map((o) => [o.id, o]))
  const lineas: Linea[] = d.cargos
    .filter((c) => obs.has(c.obligacion_id))
    .map((cargo) => {
      const o = obs.get(cargo.obligacion_id)!
      return { cargo, anio: o.anio, mes: o.mes, pagado: 0, saldo: Math.max(0, cargo.monto), aportes: [] }
    })
    .sort(
      (a, b) =>
        a.anio - b.anio ||
        a.mes - b.mes ||
        a.cargo.orden - b.cargo.orden ||
        a.cargo.id.localeCompare(b.cargo.id),
    )

  const pagos = d.pagos
    .filter((p) => p.empresa_id === empresaId)
    .sort(
      (a, b) =>
        a.fecha.localeCompare(b.fecha) || a.creado_en.localeCompare(b.creado_en) || a.id.localeCompare(b.id),
    )

  for (const pago of pagos) {
    let resto = pago.monto
    for (const l of lineas) {
      if (resto <= 0) break
      if (l.saldo <= 0) continue
      if (pago.concepto_destino !== PAGO_TODO && l.cargo.concepto !== pago.concepto_destino) continue
      const aplicado = Math.min(l.saldo, resto)
      l.pagado += aplicado
      l.saldo -= aplicado
      l.aportes?.push({ pagoId: pago.id, monto: aplicado })
      resto -= aplicado
    }
  }
  return lineas
}

/** Cobros pendientes acumulados: saldos de períodos hasta el actual inclusive. */
export function lineasDeDeuda(lineas: Linea[], actual: Periodo): Linea[] {
  return lineas.filter((l) => l.saldo > 0 && indicePeriodo(l) <= indicePeriodo(actual))
}

export function resumenDelMes(lineas: Linea[], p: Periodo) {
  const delMes = lineas.filter((l) => l.anio === p.anio && l.mes === p.mes)
  const total = delMes.reduce((s, l) => s + l.cargo.monto, 0)
  const pagado = delMes.reduce((s, l) => s + l.pagado, 0)
  return { lineas: delMes, total, pagado, saldo: Math.max(0, total - pagado) }
}

/**
 * Un mes con cargos y totalmente cubierto se muestra como Pagado. Si después se
 * elimina el pago, vuelve solo al estado elegido a mano.
 */
export function estadoEfectivo(
  ob: Obligacion | undefined,
  resumen: { total: number; saldo: number },
): EstadoObligacion {
  if (resumen.total > 0 && resumen.saldo === 0) return 'pagado'
  return ob?.estado ?? 'no_enviado'
}

export function sumarPorConcepto(lineas: Linea[]): [string, number][] {
  const totales = new Map<string, number>()
  for (const l of lineas) totales.set(l.cargo.concepto, (totales.get(l.cargo.concepto) ?? 0) + l.saldo)
  return [...totales]
}

/**
 * Número de cuota (1..n) que corresponde a un período, o `null` si el convenio
 * aún no parte, ya terminó o fue finalizado. La cuota es siempre fija: no suma
 * cuotas impagas de meses anteriores.
 */
export function cuotaDeConvenio(c: Convenio, p: Periodo): number | null {
  if (c.finalizado) return null
  const n = indicePeriodo(p) - indicePeriodo({ anio: c.anio_inicio, mes: c.mes_inicio }) + 1
  return n >= 1 && n <= c.cuotas_total ? n : null
}

/** Servicios propios de Somos Tributek: vencen el día 30 (o el último día del mes). */
const CONCEPTOS_DIA_30 = new Set([
  'HONORARIOS',
  'FORMALIZACION',
  'MODIFICACION',
  'TERMINO DE GIRO',
  'DECLARACION DE RENTA',
  'REGULARIZACION',
  'COBRANZA',
  'OTRO',
])

/** Día de vencimiento predeterminado de un concepto, o 0 si no tiene uno. */
export function diaDeVencimiento(concepto: string): number {
  if (concepto === 'IMPUESTOS') return 20
  if (concepto === 'COTIZACIONES') return 12
  return CONCEPTOS_DIA_30.has(concepto) ? 30 : 0
}

/**
 * Vencimiento predeterminado de un concepto en un período: impuestos el 20,
 * cotizaciones el 12 y servicios propios el 30 (el último día si el mes es más
 * corto). Es solo una referencia: la fecha se puede cambiar a mano.
 */
export function vencimientoSugerido(concepto: string, p: Periodo): string | null {
  const dia = diaDeVencimiento(concepto)
  if (!dia) return null
  const ultimo = new Date(Date.UTC(p.anio, p.mes, 0)).getUTCDate()
  return `${p.anio}-${String(p.mes).padStart(2, '0')}-${String(Math.min(dia, ultimo)).padStart(2, '0')}`
}

const sinTildes = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase()

const INGRESOS_PROPIOS = new Set([
  'HONORARIOS',
  'FORMALIZACION',
  'FORMALIZACIONES',
  'MODIFICACION',
  'MODIFICACIONES',
  'MODIFICACION DE SOCIEDAD',
  'MODIFICACION DE EMPRESA',
  'TERMINO DE GIRO',
  'TERMINO GIRO',
  'DECLARACION DE RENTA',
  'COBRANZA',
  'ASESORIA',
  'ASESORIA CONTABLE',
  'ASESORIA TRIBUTARIA',
  'SERVICIOS CONTABLES',
  'GESTION CONTABLE',
])
export const esIngresoPropio = (concepto: string) => INGRESOS_PROPIOS.has(sinTildes(concepto))

export interface Celda {
  monto: number
  pagado: number
  saldo: number
  /** Detalle de Cobranza de ese mes, si lo hay. */
  detalles?: string[]
}

/** Matriz concepto × mes del reporte anual. */
export function reporteAnual(lineas: Linea[], anio: number) {
  const delAnio = lineas.filter((l) => l.anio === anio)
  const nombres = [...new Set([...CONCEPTOS, ...delAnio.map((l) => l.cargo.concepto)])]
  const filas = nombres
    .map((nombre) => ({
      nombre,
      celdas: MESES.map((_, i): Celda => {
        const ls = delAnio.filter((l) => l.mes === i + 1 && l.cargo.concepto === nombre)
        return {
          monto: ls.reduce((s, l) => s + l.cargo.monto, 0),
          pagado: ls.reduce((s, l) => s + l.pagado, 0),
          saldo: ls.reduce((s, l) => s + l.saldo, 0),
          detalles: ls.map((l) => l.cargo.detalle?.trim()).filter((d): d is string => !!d),
        }
      }),
    }))
    .filter((f) => f.celdas.some((c) => c.monto > 0 || c.pagado > 0))
  const totales = MESES.map((_, i) =>
    filas.reduce<Celda>(
      (s, f) => ({
        monto: s.monto + f.celdas[i].monto,
        pagado: s.pagado + f.celdas[i].pagado,
        saldo: s.saldo + f.celdas[i].saldo,
      }),
      { monto: 0, pagado: 0, saldo: 0 },
    ),
  )
  const ganancias = MESES.map((_, i) =>
    filas.filter((f) => esIngresoPropio(f.nombre)).reduce((s, f) => s + f.celdas[i].monto, 0),
  )
  const primerMes = MESES.findIndex((_, i) => filas.some((f) => f.celdas[i].monto > 0 || f.celdas[i].pagado > 0))
  return { filas, totales, ganancias, primerMes }
}

export type EstadoCelda = 'parcial' | 'pagado' | 'pendiente' | ''

export function estadoDeCelda(c: Celda, anio: number, mes: number, actual: Periodo): EstadoCelda {
  if (c.pagado > 0 && c.saldo > 0) return 'parcial'
  if (c.monto > 0 && c.saldo === 0) return 'pagado'
  if (c.saldo > 0 && indicePeriodo({ anio, mes }) <= indicePeriodo(actual)) return 'pendiente'
  return ''
}
