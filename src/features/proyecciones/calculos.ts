import type { Datos } from '../../types/datos'
import { MESES, conceptoDeServicio, indicePeriodo, type Linea, type Periodo } from '../obligaciones/calculos'

/**
 * Proyección Honorarios: solo los ingresos propios de Somos Tributek, mes a mes.
 *
 * - Se suman únicamente estos conceptos de la obligación mensual. Impuestos,
 *   retenciones, cotizaciones, postergaciones y convenios no son ingresos de la
 *   oficina y no se consideran.
 * - Las cuotas de servicios ya están en la obligación del mes que les toca, así
 *   que un servicio en cuotas suma cada cuota en su mes, nunca su total facturado.
 * - Para los meses desde el actual en adelante, si una empresa activa aún no
 *   tiene honorarios registrados, se proyecta su honorario mensual. Si ya están
 *   registrados, se usa el registro y no se proyecta nada más (sin duplicar).
 * - Las simulaciones solo existen en pantalla: se suman como "simulado" y nunca
 *   se guardan ni tocan los registros oficiales.
 */
export const CONCEPTOS_HONORARIOS = [
  'HONORARIOS',
  'FORMALIZACION',
  'MODIFICACION',
  'TERMINO DE GIRO',
  'REGULARIZACION',
  'DECLARACION DE RENTA',
  'COBRANZA',
] as const

export const esIngresoTributek = (concepto: string) => (CONCEPTOS_HONORARIOS as readonly string[]).includes(concepto)

/** Montos de un concepto en un mes. `recibido + pendiente + proyectado + simulado = total`. */
export interface Monto {
  total: number
  /** Pagado por el cliente. */
  recibido: number
  /** Registrado en la obligación mensual y aún sin pagar. */
  pendiente: number
  /** Honorario estimado con la tarifa actual; no existe aún como cobro. */
  proyectado: number
  /** Agregado por una simulación (puede ser negativo si se simula una rebaja). */
  simulado: number
}

const cero = (): Monto => ({ total: 0, recibido: 0, pendiente: 0, proyectado: 0, simulado: 0 })
const sumar = (a: Monto, b: Monto): Monto => ({
  total: a.total + b.total,
  recibido: a.recibido + b.recibido,
  pendiente: a.pendiente + b.pendiente,
  proyectado: a.proyectado + b.proyectado,
  simulado: a.simulado + b.simulado,
})

/** Total sin simulación. */
export const original = (m: Monto) => m.total - m.simulado
/** Lo que falta por recibir (pendiente de cobro + proyectado). */
export const porRecibir = (m: Monto) => m.pendiente + m.proyectado

const aTexto = (p: Periodo) => `${p.anio}-${String(p.mes).padStart(2, '0')}`

// ---------------------------------------------------------------------------
// Simulación
// ---------------------------------------------------------------------------

export const CONCEPTOS_SIMULABLES = [
  'FORMALIZACION',
  'MODIFICACION',
  'TERMINO DE GIRO',
  'REGULARIZACION',
  'DECLARACION DE RENTA',
  'COBRANZA',
] as const

/** Honorarios promocionales de un cliente nuevo: mes 1, mes 2 y desde el mes 3. */
export const HONORARIOS_CLIENTE_NUEVO: [number, number, number] = [15000, 15000, 30000]

/** Clientes nuevos desde un mes, sin término: mes 1, mes 2 y luego el honorario normal. */
export interface EscenarioClientes {
  id: string
  tipo: 'clientes'
  referencia: string
  cantidad: number
  desde: Periodo
  /** Honorario por cliente del mes 1, del mes 2 y del mes 3 en adelante. */
  honorarios: [number, number, number]
}

/** Aumento o rebaja en pesos del honorario de cada cliente, desde un mes y sin término. */
export interface EscenarioAjuste {
  id: string
  tipo: 'ajuste'
  referencia: string
  sentido: 'aumento' | 'rebaja'
  /** Pesos por cliente y mes. */
  monto: number
  desde: Periodo
}

/** Honorario por cliente que corresponde al mes `p` de un escenario de clientes nuevos. */
export function honorarioClienteNuevo(e: EscenarioClientes, p: Periodo): number {
  const n = indicePeriodo(p) - indicePeriodo(e.desde)
  if (n < 0) return 0
  return Math.max(0, Math.round(e.honorarios[Math.min(n, 2)]) || 0)
}

/** Servicios en cuotas (formalización, modificación, etc.). */
export interface EscenarioServicio {
  id: string
  tipo: 'servicio'
  referencia: string
  concepto: string
  cantidad: number
  valor: number
  cuotas: number
  primera: Periodo
}

export type Escenario = EscenarioClientes | EscenarioAjuste | EscenarioServicio

const desdeEl = (p: Periodo, desde: Periodo) => indicePeriodo(p) >= indicePeriodo(desde)

/** Monto de cada cuota de un servicio: la diferencia por redondeo queda en la última. */
export function montoCuota(valor: number, cuotas: number, numero: number): number {
  const n = Math.max(1, Math.round(cuotas) || 1)
  const total = Math.max(0, Math.round(valor) || 0)
  const base = Math.floor(total / n)
  return numero === n ? total - base * (n - 1) : base
}

// ---------------------------------------------------------------------------
// Registros: cada cifra de la tabla es la suma de estos registros
// ---------------------------------------------------------------------------

export type EstadoIngreso = 'recibido' | 'parcial' | 'pendiente' | 'proyectado' | 'simulado'

export const ESTADOS_INGRESO: Record<EstadoIngreso, string> = {
  recibido: 'Recibido',
  parcial: 'Abono parcial',
  pendiente: 'Pendiente de cobro',
  proyectado: 'Proyectado',
  simulado: 'Simulado',
}

export interface Registro extends Monto {
  id: string
  origen: 'oficial' | 'proyectado' | 'simulado'
  nombre: string
  rut: string
  concepto: string
  anio: number
  mes: number
  /** Cuota de servicio, honorario proyectado o descripción de la simulación. */
  detalle: string
  estado: EstadoIngreso
}

type DatosProyeccion = Pick<Datos, 'empresas'> & Partial<Pick<Datos, 'servicios' | 'servicio_cuotas'>>

/** "Cuota 2 de 4" de los servicios de la empresa con ese concepto y mes. */
function textoCuotas(datos: DatosProyeccion, empresaId: string, concepto: string, p: Periodo): string {
  const servicios = (datos.servicios ?? []).filter((s) => s.empresa_id === empresaId && conceptoDeServicio(s.tipo) === concepto)
  const textos: string[] = []
  for (const s of servicios) {
    const cuotas = (datos.servicio_cuotas ?? []).filter((c) => c.servicio_id === s.id)
    for (const c of cuotas.filter((c) => c.anio === p.anio && c.mes === p.mes))
      textos.push(`Cuota ${c.numero} de ${cuotas.length}`)
  }
  return textos.join(' · ')
}

function estadoDe(m: Pick<Monto, 'total' | 'recibido'>): EstadoIngreso {
  if (m.recibido <= 0) return 'pendiente'
  return m.recibido >= m.total ? 'recibido' : 'parcial'
}

/** Registros oficiales y proyectados de un mes (sin simulación). */
function registrosOficiales(datos: DatosProyeccion, lineasPorEmpresa: Map<string, Linea[]>, p: Periodo, actual: Periodo): Registro[] {
  const salida: Registro[] = []
  const vigente = indicePeriodo(p) >= indicePeriodo(actual)

  for (const empresa of datos.empresas) {
    const lineas = (lineasPorEmpresa.get(empresa.id) ?? []).filter((l) => esIngresoTributek(l.cargo.concepto))
    const delMes = lineas.filter((l) => l.anio === p.anio && l.mes === p.mes)
    for (const l of delMes) {
      if (!l.cargo.monto) continue
      const m = { total: l.cargo.monto, recibido: l.pagado, pendiente: l.saldo, proyectado: 0, simulado: 0 }
      const detalle =
        l.cargo.concepto === 'HONORARIOS' ? '' : [textoCuotas(datos, empresa.id, l.cargo.concepto, p), l.cargo.detalle].filter(Boolean).join(' · ')
      salida.push({
        ...m,
        id: l.cargo.id,
        origen: 'oficial',
        nombre: empresa.razon_social,
        rut: empresa.rut,
        concepto: l.cargo.concepto,
        anio: p.anio,
        mes: p.mes,
        detalle,
        estado: estadoDe(m),
      })
    }

    // Honorario recurrente: solo meses actuales o futuros, sin honorarios ya registrados.
    if (!vigente || !empresa.activa || empresa.honorario_mensual <= 0) continue
    if (delMes.some((l) => l.cargo.concepto === 'HONORARIOS')) continue
    const primerHonorario = lineas
      .filter((l) => l.cargo.concepto === 'HONORARIOS' && l.cargo.monto > 0)
      .map(aTexto)
      .sort()[0]
    const inicio = empresa.fecha_ingreso?.slice(0, 7) || primerHonorario || empresa.creado_en?.slice(0, 7)
    if (!inicio || inicio > aTexto(p)) continue
    salida.push({
      total: empresa.honorario_mensual,
      recibido: 0,
      pendiente: 0,
      proyectado: empresa.honorario_mensual,
      simulado: 0,
      id: `proy-${empresa.id}-${aTexto(p)}`,
      origen: 'proyectado',
      nombre: empresa.razon_social,
      rut: empresa.rut,
      concepto: 'HONORARIOS',
      anio: p.anio,
      mes: p.mes,
      detalle: 'Honorario mensual proyectado (aún no registrado)',
      estado: 'proyectado',
    })
  }
  return salida
}

const nombreSimulacion = (e: Escenario) => `Simulación${e.referencia.trim() ? ` · ${e.referencia.trim()}` : ''}`

/** Registros simulados de un mes. El ajuste porcentual se calcula sobre los honorarios oficiales del mes. */
export function registrosSimulados(escenarios: Escenario[], p: Periodo, oficiales: Registro[]): Registro[] {
  const salida: Registro[] = []
  const base = (id: string, concepto: string, monto: number, nombre: string, detalle: string): Registro => ({
    total: monto,
    recibido: 0,
    pendiente: 0,
    proyectado: 0,
    simulado: monto,
    id: `${id}-${aTexto(p)}`,
    origen: 'simulado',
    nombre,
    rut: '',
    concepto,
    anio: p.anio,
    mes: p.mes,
    detalle,
    estado: 'simulado',
  })
  // Honorarios oficiales (registrados o proyectados) de cada cliente en el mes.
  const porCliente = new Map<string, number>()
  for (const r of oficiales)
    if (r.concepto === 'HONORARIOS' && r.total > 0) porCliente.set(`${r.rut}|${r.nombre}`, (porCliente.get(`${r.rut}|${r.nombre}`) ?? 0) + r.total)

  for (const e of escenarios) {
    if (e.tipo === 'clientes') {
      const n = Math.max(0, Math.round(e.cantidad) || 0)
      const h = honorarioClienteNuevo(e, p)
      if (!n || !h) continue
      const mes = indicePeriodo(p) - indicePeriodo(e.desde) + 1
      salida.push(
        base(e.id, 'HONORARIOS', n * h, nombreSimulacion(e), `${n} cliente${n === 1 ? '' : 's'} nuevo${n === 1 ? '' : 's'} × ${h.toLocaleString('es-CL')} · mes ${mes}`),
      )
    } else if (e.tipo === 'ajuste') {
      const m = Math.max(0, Math.round(e.monto) || 0)
      if (!m || !desdeEl(p, e.desde) || !porCliente.size) continue
      // Una rebaja nunca deja el honorario de un cliente bajo $0.
      const monto = [...porCliente.values()].reduce((s, h) => s + (e.sentido === 'aumento' ? m : -Math.min(m, h)), 0)
      if (!monto) continue
      const c = porCliente.size
      salida.push(
        base(
          e.id,
          'HONORARIOS',
          monto,
          nombreSimulacion(e),
          `${e.sentido === 'aumento' ? 'Aumento' : 'Rebaja'} de ${m.toLocaleString('es-CL')} por cliente · ${c} cliente${c === 1 ? '' : 's'}`,
        ),
      )
    } else {
      const cuotas = Math.max(1, Math.round(e.cuotas) || 1)
      const numero = indicePeriodo(p) - indicePeriodo(e.primera) + 1
      if (numero < 1 || numero > cuotas) continue
      const cantidad = Math.max(0, Math.round(e.cantidad) || 0)
      const monto = cantidad * montoCuota(e.valor, cuotas, numero)
      if (!monto) continue
      salida.push(
        base(e.id, e.concepto, monto, nombreSimulacion(e), `${cantidad} servicio${cantidad === 1 ? '' : 's'} · Cuota ${numero} de ${cuotas}`),
      )
    }
  }
  return salida
}

/** Todos los registros de un mes: oficiales, proyectados y, si hay, simulados. */
export function registrosDelMes(
  datos: DatosProyeccion,
  lineasPorEmpresa: Map<string, Linea[]>,
  p: Periodo,
  actual: Periodo,
  escenarios: Escenario[] = [],
): Registro[] {
  const oficiales = registrosOficiales(datos, lineasPorEmpresa, p, actual)
  return escenarios.length ? [...oficiales, ...registrosSimulados(escenarios, p, oficiales)] : oficiales
}

function agrupar(registros: Registro[]): Record<string, Monto> {
  const porConcepto: Record<string, Monto> = Object.fromEntries(CONCEPTOS_HONORARIOS.map((c) => [c, cero()]))
  for (const r of registros) {
    const m = porConcepto[r.concepto]
    if (!m) continue
    m.total += r.total
    m.recibido += r.recibido
    m.pendiente += r.pendiente
    m.proyectado += r.proyectado
    m.simulado += r.simulado
  }
  return porConcepto
}

/** Ingresos de Somos Tributek de un mes, por concepto. */
export function ingresosDelMes(
  datos: DatosProyeccion,
  lineasPorEmpresa: Map<string, Linea[]>,
  p: Periodo,
  actual: Periodo,
  escenarios: Escenario[] = [],
): Record<string, Monto> {
  return agrupar(registrosDelMes(datos, lineasPorEmpresa, p, actual, escenarios))
}

export interface MesProyectado {
  mes: number
  nombre: string
  porConcepto: Record<string, Monto>
  total: Monto
  registros: Registro[]
}

/** Los doce meses del año, con totales por concepto, por mes y del año. */
export function proyeccionAnual(
  datos: DatosProyeccion,
  lineasPorEmpresa: Map<string, Linea[]>,
  anio: number,
  actual: Periodo,
  escenarios: Escenario[] = [],
) {
  const meses: MesProyectado[] = MESES.map((nombre, i) => {
    const registros = registrosDelMes(datos, lineasPorEmpresa, { anio, mes: i + 1 }, actual, escenarios)
    const porConcepto = agrupar(registros)
    return { mes: i + 1, nombre, porConcepto, registros, total: Object.values(porConcepto).reduce(sumar, cero()) }
  })
  const conceptos = CONCEPTOS_HONORARIOS.map((concepto) => ({
    concepto,
    total: meses.map((m) => m.porConcepto[concepto]).reduce(sumar, cero()),
  }))
  return {
    meses,
    /** Solo los conceptos con algún monto en el año, en el orden de la lista. */
    conceptos: conceptos.filter((c) => c.total.total !== 0 || c.total.simulado !== 0),
    total: meses.map((m) => m.total).reduce(sumar, cero()),
  }
}

// ---------------------------------------------------------------------------
// Desglose
// ---------------------------------------------------------------------------

/** Qué cifra de la tabla se seleccionó. */
export type Medida = 'total' | 'recibido' | 'porRecibir'

export interface Seleccion {
  /** null = todos los conceptos. */
  concepto: string | null
  /** null = todo el año. */
  mes: number | null
  medida: Medida
}

/** Valor de un registro según la cifra seleccionada. */
export function valorSegun(r: Monto, medida: Medida): number {
  if (medida === 'recibido') return r.recibido
  if (medida === 'porRecibir') return porRecibir(r)
  return r.total
}

/**
 * Registros que componen la cifra seleccionada, ordenados por mes y empresa.
 * La suma de `valorSegun` de estos registros es exactamente la cifra de la tabla.
 */
export function desglose(meses: MesProyectado[], s: Seleccion): Registro[] {
  return meses
    .filter((m) => s.mes === null || m.mes === s.mes)
    .flatMap((m) => m.registros)
    .filter((r) => (s.concepto === null || r.concepto === s.concepto) && valorSegun(r, s.medida) !== 0)
    .sort(
      (a, b) =>
        a.mes - b.mes ||
        Number(a.origen === 'simulado') - Number(b.origen === 'simulado') ||
        a.nombre.localeCompare(b.nombre, 'es') ||
        CONCEPTOS_HONORARIOS.indexOf(a.concepto as never) - CONCEPTOS_HONORARIOS.indexOf(b.concepto as never),
    )
}
