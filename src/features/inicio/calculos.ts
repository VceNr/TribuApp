import type { Datos, Empresa, Recordatorio } from '../../types/datos'
import { checklistCompleto } from '../balances/calculos'
import { estaFacturado } from '../facturacion/calculos'
import {
  estadoEfectivo,
  hoyChile,
  indicePeriodo,
  lineasDeDeuda,
  resumenDelMes,
  vencimientoSugerido,
  type Linea,
  type Periodo,
} from '../obligaciones/calculos'

/** Resumen de Inicio: junta lo que cada módulo tiene pendiente. */

export type Urgencia = 'vencido' | 'hoy' | 'pronto' | 'vigente'

/** Días que faltan para una fecha, contados en el calendario (no en horas). */
export function diasHasta(fecha: string, hoy: string): number {
  const dia = (f: string) => Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10))
  return Math.round((dia(fecha) - dia(hoy)) / 86400000)
}

export function urgencia(dias: number): Urgencia {
  if (dias < 0) return 'vencido'
  if (dias === 0) return 'hoy'
  return dias <= 7 ? 'pronto' : 'vigente'
}

export interface Vencimiento {
  id: string
  empresa: Empresa
  concepto: string
  monto: number
  fecha: string
  dias: number
  estado: Urgencia
}

/**
 * Conceptos de la agenda, en el orden en que se muestran: solo obligaciones
 * tributarias y previsionales de los clientes (impuestos, cotizaciones,
 * postergaciones y convenios). Los honorarios y servicios propios de Somos
 * Tributek no aparecen aquí.
 */
export const CONCEPTOS_AGENDA = ['IMPUESTOS', 'COTIZACIONES', 'POSTERGACION', 'CONVENIO']

/** Fecha de la agenda: la del cargo; si no tiene, la predeterminada (convenio: último día del mes). */
function fechaDeAgenda(concepto: string, vencimiento: string | null, p: Periodo): string | null {
  if (vencimiento) return vencimiento
  if (concepto !== 'CONVENIO') return vencimientoSugerido(concepto, p)
  const ultimo = new Date(Date.UTC(p.anio, p.mes, 0)).getUTCDate()
  return `${p.anio}-${String(p.mes).padStart(2, '0')}-${ultimo}`
}

/**
 * Impuestos, cotizaciones, postergaciones y convenios con saldo pendiente, tomados de la obligación
 * mensual. Muestra solo el saldo (descontados abonos); los montos en $0 o ya
 * pagados no aparecen. La fecha es la del cargo y, si no tiene, la
 * predeterminada (impuestos el 20, cotizaciones el 12).
 */
export function vencimientos(
  datos: Pick<Datos, 'empresas'>,
  lineasPorEmpresa: Map<string, Linea[]>,
  hoy = hoyChile(),
  /** Horizonte en días: más allá no se muestra. */
  horizonte = 30,
): Vencimiento[] {
  const salida: Vencimiento[] = []
  for (const empresa of datos.empresas) {
    if (!empresa.activa) continue
    for (const l of lineasPorEmpresa.get(empresa.id) ?? []) {
      if (!CONCEPTOS_AGENDA.includes(l.cargo.concepto) || l.cargo.monto <= 0 || l.saldo <= 0) continue
      const fecha = fechaDeAgenda(l.cargo.concepto, l.cargo.vencimiento, l)
      if (!fecha) continue
      const dias = diasHasta(fecha, hoy)
      if (dias > horizonte) continue
      salida.push({ id: l.cargo.id, empresa, concepto: l.cargo.concepto, monto: l.saldo, fecha, dias, estado: urgencia(dias) })
    }
  }
  return salida.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.empresa.razon_social.localeCompare(b.empresa.razon_social, 'es'))
}

export interface RecordatorioConEmpresa extends Recordatorio {
  empresa: Empresa | null
  dias: number
  estado: Urgencia
}

export function recordatoriosPendientes(datos: Datos, hoy = hoyChile(), horizonte = 30): RecordatorioConEmpresa[] {
  return datos.recordatorios
    .filter((r) => !r.hecho && diasHasta(r.fecha, hoy) <= horizonte)
    .map((r) => {
      const dias = diasHasta(r.fecha, hoy)
      return { ...r, empresa: datos.empresas.find((e) => e.id === r.empresa_id) ?? null, dias, estado: urgencia(dias) }
    })
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
}

export function resumenInicio(datos: Datos, lineasPorEmpresa: Map<string, Linea[]>, actual: Periodo, hoy = hoyChile()) {
  const activas = datos.empresas.filter((e) => e.activa)

  // Obligaciones del mes que aún no se envían.
  const sinEnviar = activas.filter((e) => {
    const lineas = lineasPorEmpresa.get(e.id) ?? []
    const ob = datos.obligaciones.find((o) => o.empresa_id === e.id && o.anio === actual.anio && o.mes === actual.mes)
    return estadoEfectivo(ob, resumenDelMes(lineas, actual)) === 'no_enviado'
  })

  // Balances del año tributario en curso que no se han comenzado.
  const anioTributario = actual.anio + 1
  // Checklist de balance del año tributario en curso que aún no está completo.
  const checklistPendiente = activas.filter(
    (e) => !checklistCompleto(datos.balances.find((b) => b.empresa_id === e.id && b.anio_tributario === anioTributario)?.checklist),
  )

  // Servicios adicionales que todavía no tienen factura, programados hasta el mes actual
  // (los de meses anteriores siguen pendientes en su período; los futuros aún no se muestran).
  const porFacturar = datos.facturacion_items.filter(
    (f) => f.tipo === 'otro' && !estaFacturado(f) && f.estado === 'PENDIENTE' && indicePeriodo(f) <= indicePeriodo(actual),
  )

  const deuda = activas.reduce((s, e) => s + lineasDeDeuda(lineasPorEmpresa.get(e.id) ?? [], actual).reduce((t, l) => t + l.saldo, 0), 0)
  const vence = vencimientos(datos, lineasPorEmpresa, hoy)

  return {
    empresas: activas.length,
    sinEnviar,
    checklistPendiente,
    anioTributario,
    porFacturar,
    deuda,
    vencimientos: vence,
    atrasados: vence.filter((v) => v.estado === 'vencido'),
    recordatorios: recordatoriosPendientes(datos, hoy),
  }
}

// ---------------------------------------------------------------------------
// Agenda de Inicio
// ---------------------------------------------------------------------------

const ZONA = 'America/Santiago'

/** "Miércoles, 25 de noviembre de 2026", en hora de Chile. */
export function fechaLarga(ahora = new Date()): string {
  const t = new Intl.DateTimeFormat('es-CL', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(ahora)
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Saludo según la hora de Chile: mañana de 5 a 12, tarde hasta las 20. */
export function saludo(ahora = new Date()): string {
  const hora = Number(new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', hourCycle: 'h23' }).format(ahora))
  if (hora >= 5 && hora < 12) return '¡Buen día!'
  if (hora >= 12 && hora < 20) return '¡Buenas tardes!'
  return '¡Buenas noches!'
}

/** Separa los vencimientos en atrasados, para hoy y próximos (mismo orden por fecha). */
export function agendaDeVencimientos(lista: Vencimiento[]) {
  return {
    atrasados: lista.filter((v) => v.dias < 0),
    hoy: lista.filter((v) => v.dias === 0),
    proximos: lista.filter((v) => v.dias > 0),
  }
}

/**
 * Agenda agrupada por tipo (impuestos, cotizaciones, postergaciones, convenios),
 * cada grupo ordenado por fecha y con su total. Los tipos sin pendientes quedan
 * con lista vacía.
 */
export function agendaPorTipo(lista: Vencimiento[]) {
  return CONCEPTOS_AGENDA.map((concepto) => {
    const items = lista.filter((v) => v.concepto === concepto)
    return { concepto, lista: items, total: items.reduce((s, v) => s + v.monto, 0), atrasados: items.filter((v) => v.dias < 0).length }
  })
}

// ---------------------------------------------------------------------------
// Calendario de tareas personales
// ---------------------------------------------------------------------------

const dosDigitos = (n: number) => String(n).padStart(2, '0')

/**
 * Celdas del calendario de un mes, semanas de lunes a domingo. Los días de
 * relleno antes del 1 y después del último día quedan en null.
 */
export function diasDelCalendario(anio: number, mes: number): (string | null)[] {
  const primero = new Date(Date.UTC(anio, mes - 1, 1)).getUTCDay() // 0 = domingo
  const vacios = (primero + 6) % 7
  const dias = new Date(Date.UTC(anio, mes, 0)).getUTCDate()
  const celdas: (string | null)[] = Array(vacios).fill(null)
  for (let d = 1; d <= dias; d++) celdas.push(`${anio}-${dosDigitos(mes)}-${dosDigitos(d)}`)
  while (celdas.length % 7) celdas.push(null)
  return celdas
}

/** Tareas pendientes y completadas por fecha (aaaa-mm-dd). */
export function tareasPorDia(tareas: Pick<Recordatorio, 'fecha' | 'hecho'>[]) {
  const porDia = new Map<string, { pendientes: number; hechas: number }>()
  for (const t of tareas) {
    const d = porDia.get(t.fecha) ?? { pendientes: 0, hechas: 0 }
    if (t.hecho) d.hechas++
    else d.pendientes++
    porDia.set(t.fecha, d)
  }
  return porDia
}

/** Total por facturar: los servicios sin monto no suman, solo se cuentan. */
export function totalPorFacturar(items: { monto: number }[]) {
  return {
    total: items.reduce((s, f) => s + (f.monto > 0 ? f.monto : 0), 0),
    sinMonto: items.filter((f) => !(f.monto > 0)).length,
  }
}
