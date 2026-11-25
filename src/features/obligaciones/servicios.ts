import type { Datos, EstadoServicio, EstadoTarea, Servicio, ServicioCuota } from '../../types/datos'
import {
  CHECKLIST_SERVICIO,
  conceptoDeServicio,
  indicePeriodo,
  lineasDeEmpresa,
  type Linea,
  type Periodo,
} from './calculos'

/**
 * Servicios por empresa: checklist, avance y cobro en cuotas. Funciones puras.
 *
 * Cómo se conecta con el resto:
 * - El valor total se factura una sola vez (Facturación → Otros servicios).
 * - Cada cuota se suma al concepto del servicio en la obligación mensual de su
 *   mes. El cargo guarda en `monto_servicios` cuánto viene de cuotas, así lo
 *   digitado a mano se conserva y una edición nunca duplica montos.
 * - Los pagos se aplican al cargo del mes (del más antiguo al más nuevo) y se
 *   reparten entre las cuotas de ese mes en orden de registro del servicio.
 */

// ---------------------------------------------------------------------------
// Checklist y avance
// ---------------------------------------------------------------------------

export const tareasDe = (tipo: string) => CHECKLIST_SERVICIO[tipo] ?? []
export const tieneChecklist = (tipo: string) => tareasDe(tipo).length > 0

export function avanceServicio(s: Pick<Servicio, 'tipo' | 'checklist' | 'estado'>) {
  const tareas = tareasDe(s.tipo)
  if (!tareas.length) {
    const porcentaje = s.estado === 'completado' ? 100 : s.estado === 'en_proceso' ? 50 : 0
    return { completadas: 0, aplicables: 0, porcentaje, tieneChecklist: false }
  }
  const estados = tareas.map((t) => s.checklist[t] ?? 'pendiente')
  // Las tareas «No corresponde» no cuentan para el avance.
  const aplicables = estados.filter((e) => e !== 'no_corresponde').length
  const completadas = estados.filter((e) => e === 'completado').length
  const porcentaje = aplicables ? Math.round((completadas / aplicables) * 100) : 100
  return { completadas, aplicables, porcentaje, tieneChecklist: true }
}

/** Con checklist, el estado general sale del avance. Sin checklist, se elige a mano. */
export function estadoDeServicio(s: Pick<Servicio, 'tipo' | 'checklist' | 'estado'>): EstadoServicio {
  if (!tieneChecklist(s.tipo)) return s.estado
  const a = avanceServicio(s)
  const algoIniciado = tareasDe(s.tipo).some((t) => {
    const e: EstadoTarea = s.checklist[t] ?? 'pendiente'
    return e === 'en_proceso' || e === 'completado'
  })
  if (a.porcentaje === 100) return 'completado'
  return algoIniciado ? 'en_proceso' : 'pendiente'
}

// ---------------------------------------------------------------------------
// Cuotas
// ---------------------------------------------------------------------------

export const sumarMeses = (p: Periodo, n: number): Periodo => {
  const i = p.anio * 12 + (p.mes - 1) + n
  return { anio: Math.floor(i / 12), mes: (i % 12) + 1 }
}

/** Fecha aaaa-mm-dd del día indicado en ese mes (o el último día si el mes es más corto). */
export function fechaDelMes(p: Periodo, dia: number): string {
  const ultimo = new Date(Date.UTC(p.anio, p.mes, 0)).getUTCDate()
  const d = Math.min(Math.max(1, Math.round(dia) || 1), ultimo)
  return `${p.anio}-${String(p.mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export interface CuotaBorrador {
  /** Vacío si la cuota es nueva. */
  id: string
  numero: number
  anio: number
  mes: number
  monto: number
  vencimiento: string | null
  /** Tiene pagos aplicados: no se cambia automáticamente. */
  bloqueada: boolean
}

/**
 * Reparte el valor total en cuotas mensuales consecutivas desde la primera.
 * Las cuotas bloqueadas (con pagos) se mantienen; el saldo se reparte en las
 * demás y la diferencia por redondeo queda en la última.
 */
export function distribuirCuotas(o: {
  total: number
  cantidad: number
  primera: Periodo
  diaVencimiento: number
  bloqueadas?: CuotaBorrador[]
}): CuotaBorrador[] {
  const bloqueadas = (o.bloqueadas ?? []).filter((c) => c.bloqueada)
  const cantidad = Math.max(bloqueadas.length, Math.round(o.cantidad) || 0)
  const numerosLibres: number[] = []
  for (let n = 1; numerosLibres.length < cantidad - bloqueadas.length; n++)
    if (!bloqueadas.some((c) => c.numero === n)) numerosLibres.push(n)
  const restante = Math.max(0, Math.round(o.total) - bloqueadas.reduce((s, c) => s + c.monto, 0))
  const n = numerosLibres.length
  const base = n ? Math.floor(restante / n) : 0
  const nuevas: CuotaBorrador[] = numerosLibres.map((numero, i) => {
    const p = sumarMeses(o.primera, numero - 1)
    return {
      id: '',
      numero,
      ...p,
      monto: i === n - 1 ? restante - base * (n - 1) : base,
      vencimiento: fechaDelMes(p, o.diaVencimiento),
      bloqueada: false,
    }
  })
  return [...bloqueadas, ...nuevas].sort((a, b) => a.numero - b.numero)
}

/**
 * Cuánto de cada cuota está pagado. Usa lo pagado del cargo del mes y lo reparte
 * entre las cuotas de ese concepto y mes, en orden de registro del servicio.
 */
export function pagadoPorCuota(
  datos: Pick<Datos, 'servicios' | 'servicio_cuotas'>,
  lineasPorEmpresa: Map<string, Linea[]>,
): Map<string, number> {
  const servicios = new Map(datos.servicios.map((s) => [s.id, s]))
  const pagado = new Map<string, number>()
  const grupos = new Map<string, ServicioCuota[]>()
  for (const c of datos.servicio_cuotas) {
    const s = servicios.get(c.servicio_id)
    if (!s) continue
    const clave = `${s.empresa_id}|${conceptoDeServicio(s.tipo)}|${c.anio}|${c.mes}`
    grupos.set(clave, [...(grupos.get(clave) ?? []), c])
  }
  for (const [clave, cuotas] of grupos) {
    const [empresaId, concepto, anio, mes] = clave.split('|')
    const lineas = (lineasPorEmpresa.get(empresaId) ?? []).filter(
      (l) => l.cargo.concepto === concepto && l.anio === Number(anio) && l.mes === Number(mes),
    )
    let disponible = lineas.reduce((s, l) => s + l.pagado, 0)
    cuotas.sort((a, b) => {
      const sa = servicios.get(a.servicio_id)!
      const sb = servicios.get(b.servicio_id)!
      return sa.creado_en.localeCompare(sb.creado_en) || sa.id.localeCompare(sb.id) || a.numero - b.numero
    })
    for (const c of cuotas) {
      const aplicado = Math.min(c.monto, Math.max(0, disponible))
      pagado.set(c.id, aplicado)
      disponible -= aplicado
    }
  }
  return pagado
}

export function lineasPorEmpresaDe(datos: Datos, empresaIds: string[]): Map<string, Linea[]> {
  return new Map(empresaIds.map((id) => [id, lineasDeEmpresa(id, datos)]))
}

export interface CuotaConPago extends ServicioCuota {
  pagado: number
  saldo: number
  bloqueada: boolean
}

/** Cuotas de un servicio con lo pagado de cada una. */
export function cuotasConPago(datos: Datos, servicio: Servicio): CuotaConPago[] {
  const pagado = pagadoPorCuota(datos, lineasPorEmpresaDe(datos, [servicio.empresa_id]))
  return datos.servicio_cuotas
    .filter((c) => c.servicio_id === servicio.id)
    .sort((a, b) => a.numero - b.numero)
    .map((c) => {
      const p = pagado.get(c.id) ?? 0
      return { ...c, pagado: p, saldo: Math.max(0, c.monto - p), bloqueada: p > 0 }
    })
}

/**
 * Montos ya digitados a mano en la obligación mensual para el concepto del
 * servicio, en los meses de las cuotas. Sirve para advertir un posible cobro doble.
 */
export function cobrosManuales(datos: Datos, empresaId: string, concepto: string, periodos: Periodo[]) {
  const unicos = [...new Map(periodos.map((p) => [indicePeriodo(p), p])).values()]
  return unicos
    .map((p) => {
      const ob = datos.obligaciones.find((o) => o.empresa_id === empresaId && o.anio === p.anio && o.mes === p.mes)
      const cargo = ob && datos.cargos.find((c) => c.obligacion_id === ob.id && c.concepto === concepto)
      return { anio: p.anio, mes: p.mes, manual: cargo ? Math.max(0, cargo.monto - (cargo.monto_servicios ?? 0)) : 0 }
    })
    .filter((x) => x.manual > 0)
}
