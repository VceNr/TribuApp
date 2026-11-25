import { repo } from '../../datos/repositorio'
import type { Balance, ContenidoBalance, EstadoBalance } from '../../types/datos'
import { ESTADOS_BALANCE } from '../../types/datos'
import { balanceVacio, validarChecklist, validarContenido } from './calculos'

/** Aplica un cambio sobre el balance guardado (o uno nuevo). Nunca crea dos para la misma empresa y año. */
async function actualizar(empresaId: string, anio: number, cambio: Partial<Balance>) {
  if (!Number.isInteger(anio) || anio < 2020 || anio > 2100) throw new Error('Año tributario inválido.')
  const previo = (await repo.listar('balances')).find((b) => b.empresa_id === empresaId && b.anio_tributario === anio)
  const base = previo ?? { ...balanceVacio(empresaId, anio), id: crypto.randomUUID() }
  await repo.guardar('balances', [{ ...base, ...cambio, actualizado_en: new Date().toISOString() }])
}

export const guardarChecklist = (empresaId: string, anio: number, checklist: Balance['checklist']) =>
  actualizar(empresaId, anio, { checklist: validarChecklist(checklist) })

export async function guardarFicha(empresaId: string, anio: number, estado: EstadoBalance, contenido: ContenidoBalance) {
  if (!ESTADOS_BALANCE.includes(estado)) throw new Error('Estado inválido.')
  await actualizar(empresaId, anio, { estado, contenido: validarContenido(contenido) })
}

export const guardarUtilidad = (empresaId: string, anio: number, utilidad: number | null) =>
  actualizar(empresaId, anio, { utilidad_estimada: utilidad })
