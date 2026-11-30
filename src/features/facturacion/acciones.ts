import { repo } from '../../datos/repositorio'
import type { Datos, FacturacionItem } from '../../types/datos'
import type { Periodo } from '../obligaciones/calculos'
import { estaFacturado, nuevoItem, periodoDeEmision } from './calculos'

const id = () => crypto.randomUUID()
const entero = (n: unknown) => Math.max(0, Math.round(Number(n) || 0))

/**
 * Guarda una fila. Una fila mensual aún sin guardar se crea aquí; si ya existe una
 * para esa empresa y período se reutiliza, así nunca se duplica.
 */
export async function guardarItem(borrador: FacturacionItem) {
  let destino = borrador.id
  let creado_en = borrador.creado_en
  // Un servicio con fecha real de emisión pasa al período de esa fecha (sin duplicarse:
  // es el mismo registro, solo cambia su mes). No toca cobros, pagos ni cuotas.
  const emision = periodoDeEmision(borrador)
  if (emision) borrador = { ...borrador, ...emision }
  if (borrador.tipo === 'mensual') {
    const existente = (await repo.listar('facturacion_items')).find(
      (f) =>
        f.tipo === 'mensual' &&
        f.empresa_id === borrador.empresa_id &&
        f.anio === borrador.anio &&
        f.mes === borrador.mes,
    )
    if (existente) {
      destino = existente.id
      creado_en = existente.creado_en
    }
  }
  await repo.guardar('facturacion_items', [
    {
      ...borrador,
      id: destino || id(),
      creado_en: creado_en || new Date().toISOString(),
      monto: entero(borrador.monto),
      fecha_factura: borrador.fecha_factura || null,
    },
  ])
}

export async function agregarOtroServicio(p: Periodo) {
  await guardarItem(nuevoItem({ anio: p.anio, mes: p.mes, tipo: 'otro' }))
}

export async function eliminarOtroServicio(item: FacturacionItem) {
  if (item.tipo !== 'otro') throw new Error('Solo se pueden eliminar servicios adicionales.')
  if (estaFacturado(item))
    throw new Error('Este documento ya tiene factura o nota de crédito y debe conservarse en el histórico.')
  await repo.eliminar('facturacion_items', [item.id])
}

export async function guardarTotalSii(datos: Datos, p: Periodo, total: number) {
  const previo = datos.facturacion_periodos.find((x) => x.anio === p.anio && x.mes === p.mes)
  await repo.guardar('facturacion_periodos', [{ id: previo?.id ?? id(), ...p, total_sii: entero(total) }])
}
