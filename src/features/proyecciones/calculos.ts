import type { Datos } from '../../types/datos'
import { MESES, indicePeriodo, type Linea, type Periodo } from '../obligaciones/calculos'

/**
 * Proyección Honorarios: solo los ingresos propios de TRIBUTEK, mes a mes.
 *
 * - Se suman únicamente estos conceptos de la obligación mensual. Impuestos,
 *   retenciones, cotizaciones, postergaciones y convenios no son ingresos de la
 *   oficina y no se consideran.
 * - Las cuotas de servicios ya están en la obligación del mes que les toca, así
 *   que un servicio en cuotas suma cada cuota en su mes, nunca su total facturado.
 * - Para los meses desde el actual en adelante, si una empresa activa aún no
 *   tiene honorarios registrados, se proyecta su honorario mensual. Si ya están
 *   registrados, se usa el registro y no se proyecta nada más (sin duplicar).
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

/** Montos de un concepto en un mes. `recibido + pendiente + proyectado = total`. */
export interface Monto {
  total: number
  /** Pagado por el cliente. */
  recibido: number
  /** Registrado en la obligación mensual y aún sin pagar. */
  pendiente: number
  /** Honorario estimado con la tarifa actual; no existe aún como cobro. */
  proyectado: number
}

const cero = (): Monto => ({ total: 0, recibido: 0, pendiente: 0, proyectado: 0 })
const sumar = (a: Monto, b: Monto): Monto => ({
  total: a.total + b.total,
  recibido: a.recibido + b.recibido,
  pendiente: a.pendiente + b.pendiente,
  proyectado: a.proyectado + b.proyectado,
})

const aTexto = (p: Periodo) => `${p.anio}-${String(p.mes).padStart(2, '0')}`

/** Ingresos de TRIBUTEK de un mes, por concepto. */
export function ingresosDelMes(
  datos: Pick<Datos, 'empresas'>,
  lineasPorEmpresa: Map<string, Linea[]>,
  p: Periodo,
  actual: Periodo,
): Record<string, Monto> {
  const porConcepto: Record<string, Monto> = Object.fromEntries(CONCEPTOS_HONORARIOS.map((c) => [c, cero()]))
  const vigente = indicePeriodo(p) >= indicePeriodo(actual)

  for (const empresa of datos.empresas) {
    const lineas = (lineasPorEmpresa.get(empresa.id) ?? []).filter((l) => esIngresoTributek(l.cargo.concepto))
    const delMes = lineas.filter((l) => l.anio === p.anio && l.mes === p.mes)
    for (const l of delMes) {
      const m = porConcepto[l.cargo.concepto]
      m.total += l.cargo.monto
      m.recibido += l.pagado
      m.pendiente += l.saldo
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
    const m = porConcepto.HONORARIOS
    m.total += empresa.honorario_mensual
    m.proyectado += empresa.honorario_mensual
  }
  return porConcepto
}

export interface MesProyectado {
  mes: number
  nombre: string
  porConcepto: Record<string, Monto>
  total: Monto
}

/** Los doce meses del año, con totales por concepto, por mes y del año. */
export function proyeccionAnual(datos: Pick<Datos, 'empresas'>, lineasPorEmpresa: Map<string, Linea[]>, anio: number, actual: Periodo) {
  const meses: MesProyectado[] = MESES.map((nombre, i) => {
    const porConcepto = ingresosDelMes(datos, lineasPorEmpresa, { anio, mes: i + 1 }, actual)
    return { mes: i + 1, nombre, porConcepto, total: Object.values(porConcepto).reduce(sumar, cero()) }
  })
  const conceptos = CONCEPTOS_HONORARIOS.map((concepto) => ({
    concepto,
    total: meses.map((m) => m.porConcepto[concepto]).reduce(sumar, cero()),
  }))
  return {
    meses,
    /** Solo los conceptos con algún monto en el año, en el orden de la lista. */
    conceptos: conceptos.filter((c) => c.total.total > 0),
    total: meses.map((m) => m.total).reduce(sumar, cero()),
  }
}
