import { repo } from '../../datos/repositorio'
import type { Datos, Recordatorio } from '../../types/datos'

export async function guardarRecordatorio(b: { id?: string; texto: string; fecha: string; empresa_id: string | null }) {
  const texto = b.texto.trim()
  if (!texto) throw new Error('Escribe el texto del recordatorio.')
  if (!b.fecha) throw new Error('Indica la fecha del recordatorio.')
  const previo = b.id ? (await repo.listar('recordatorios')).find((r) => r.id === b.id) : undefined
  const recordatorio: Recordatorio = {
    id: previo?.id ?? crypto.randomUUID(),
    texto,
    fecha: b.fecha,
    empresa_id: b.empresa_id,
    hecho: previo?.hecho ?? false,
    creado_en: previo?.creado_en ?? new Date().toISOString(),
  }
  await repo.guardar('recordatorios', [recordatorio])
}

export async function marcarRecordatorio(datos: Pick<Datos, 'recordatorios'>, id: string, hecho: boolean) {
  const r = datos.recordatorios.find((x) => x.id === id)
  if (r) await repo.guardar('recordatorios', [{ ...r, hecho }])
}

export async function eliminarRecordatorio(id: string) {
  await repo.eliminar('recordatorios', [id])
}
