import type { Datos, Empresa, Recordatorio } from '../../types/datos'
import { checklistCompleto } from '../balances/calculos'
import { estaFacturado } from '../facturacion/calculos'
import {
  estadoEfectivo,
  hoyChile,
  lineasDeDeuda,
  resumenDelMes,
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
 * Cargos con fecha de vencimiento y saldo pendiente. La fecha es la de cada
 * cargo, editable en la ficha de la empresa, no un día fijo del mes.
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
      const fecha = l.cargo.vencimiento
      if (!fecha || l.saldo <= 0) continue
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

  // Servicios adicionales registrados que todavía no tienen monto ni factura.
  // Servicios adicionales registrados que todavía no tienen factura.
  const porFacturar = datos.facturacion_items.filter((f) => f.tipo === 'otro' && !estaFacturado(f) && f.estado === 'PENDIENTE')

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

/** Total por facturar: los servicios sin monto no suman, solo se cuentan. */
export function totalPorFacturar(items: { monto: number }[]) {
  return {
    total: items.reduce((s, f) => s + (f.monto > 0 ? f.monto : 0), 0),
    sinMonto: items.filter((f) => !(f.monto > 0)).length,
  }
}
