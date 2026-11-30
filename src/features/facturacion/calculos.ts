import type { Datos, FacturacionItem } from '../../types/datos'
import { indicePeriodo, type Periodo } from '../obligaciones/calculos'

/** Cálculos de Facturación mensual, portados del sistema original. */

const ABREVIATURAS = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGOS', 'SEPT', 'OCT', 'NOV', 'DIC']

/** La factura del período cobra los servicios del mes anterior: "SERV. MENSUALES OCT 2026". */
export function glosaMensual(p: Periodo): string {
  const mes = p.mes === 1 ? 12 : p.mes - 1
  const anio = p.mes === 1 ? p.anio - 1 : p.anio
  return `SERV. MENSUALES ${ABREVIATURAS[mes - 1]} ${anio}`
}

/** Fila con todos sus campos; `id` vacío significa que todavía no se ha guardado. */
export function nuevoItem(parcial: Partial<FacturacionItem> & Pick<FacturacionItem, 'anio' | 'mes' | 'tipo'>): FacturacionItem {
  return {
    id: '',
    empresa_id: null,
    nombre: '',
    rut: '',
    monto: 0,
    monto_editado: false,
    glosa: '',
    numero_factura: '',
    fecha_factura: null,
    estado: 'PENDIENTE',
    factura_anulada: '',
    numero_nota_credito: '',
    factura_reemplazo: '',
    notas: '',
    servicio_id: null,
    creado_en: '',
    ...parcial,
  }
}

/**
 * Período al que debe trasladarse un servicio (Otros servicios) según su fecha
 * real de emisión, o null si no tiene fecha o ya está en ese mes. Las filas de
 * honorarios mensuales no se trasladan: cada una pertenece a su período.
 */
export function periodoDeEmision(f: Pick<FacturacionItem, 'tipo' | 'fecha_factura' | 'anio' | 'mes'>): Periodo | null {
  if (f.tipo !== 'otro' || !f.fecha_factura || !/^\d{4}-\d{2}-\d{2}$/.test(f.fecha_factura)) return null
  const anio = Number(f.fecha_factura.slice(0, 4))
  const mes = Number(f.fecha_factura.slice(5, 7))
  if (!anio || mes < 1 || mes > 12 || (anio === f.anio && mes === f.mes)) return null
  return { anio, mes }
}

export const estaFacturado = (f: FacturacionItem) =>
  !!(f.numero_factura || f.numero_nota_credito || f.factura_reemplazo)

/** Una fila sin factura, sin monto manual y pendiente todavía puede seguir los datos de la empresa. */
const sigueALaEmpresa = (f: FacturacionItem) => !f.monto_editado && !estaFacturado(f) && f.estado === 'PENDIENTE'

/**
 * Filas del período. Las mensuales salen de las empresas activas, de modo que una
 * empresa nueva aparece sola, sin crear registros: la fila se guarda recién cuando
 * se edita. Nombre, RUT y honorario quedan congelados en los períodos pasados y
 * en las filas ya facturadas o con monto manual.
 */
export function filasDelPeriodo(datos: Datos, p: Periodo, actual: Periodo) {
  const delPeriodo = datos.facturacion_items.filter((f) => f.anio === p.anio && f.mes === p.mes)
  const guardadas = new Map(
    delPeriodo.filter((f) => f.tipo === 'mensual' && f.empresa_id).map((f) => [f.empresa_id!, f]),
  )
  const vigente = indicePeriodo(p) >= indicePeriodo(actual)
  const prefijo = `${p.anio}-${String(p.mes).padStart(2, '0')}`

  const honorario = (empresaId: string, tarifa: number) => {
    const ob = datos.obligaciones.find((o) => o.empresa_id === empresaId && o.anio === p.anio && o.mes === p.mes)
    const cargo = ob && datos.cargos.find((c) => c.obligacion_id === ob.id && c.concepto === 'HONORARIOS')
    return cargo ? cargo.monto : tarifa
  }

  const mensuales: FacturacionItem[] = []
  for (const e of datos.empresas) {
    const guardada = guardadas.get(e.id)
    const alDia = { nombre: e.razon_social, rut: e.rut, monto: honorario(e.id, e.honorario_mensual) }
    if (guardada) {
      mensuales.push(vigente && e.activa && sigueALaEmpresa(guardada) ? { ...guardada, ...alDia } : guardada)
    } else if (e.activa && (!e.fecha_ingreso || e.fecha_ingreso.slice(0, 7) <= prefijo) && !(alDia.monto === 0 && e.honorario_mensual > 0)) {
      // Un honorario dejado en $0 en la obligación del mes no genera fila de facturación.
      mensuales.push(nuevoItem({ anio: p.anio, mes: p.mes, tipo: 'mensual', empresa_id: e.id, glosa: glosaMensual(p), ...alDia }))
    }
  }
  mensuales.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))

  const otros = delPeriodo
    .filter((f) => f.tipo === 'otro')
    .sort((a, b) => a.creado_en.localeCompare(b.creado_en))
  return { mensuales, otros }
}

/** Las facturas anuladas con nota de crédito no suman. */
export function totalValido(filas: FacturacionItem[]): number {
  return filas.filter((f) => f.estado !== 'ANULADA / NC').reduce((s, f) => s + (f.monto || 0), 0)
}

export function buscarFacturas(datos: Datos, texto: string): FacturacionItem[] {
  const q = texto.trim().toLowerCase()
  if (!q) return []
  return datos.facturacion_items
    .filter((f) =>
      `${f.nombre} ${f.rut} ${f.rut.replace(/[^0-9kK]/g, '')} ${f.numero_factura} ${f.factura_anulada} ${f.numero_nota_credito} ${f.factura_reemplazo}`
        .toLowerCase()
        .includes(q),
    )
    .sort((a, b) => indicePeriodo(b) - indicePeriodo(a))
}
