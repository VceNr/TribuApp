import { useSyncExternalStore } from 'react'
import type { Escenario } from './calculos'

/**
 * Simulaciones de Proyección Honorarios guardadas en este navegador, en una
 * clave propia y separada de los datos oficiales: nunca se escriben en
 * empresas, obligaciones, facturación, servicios ni pagos. Se conservan al
 * salir del modo simulación, cambiar de año o de módulo, recargar, cerrar
 * sesión o cerrar la aplicación. Solo se borran con «Eliminar» o con
 * «Limpiar simulación» (previa confirmación).
 */
export const CLAVE_SIMULACIONES = 'tribuapp:simulaciones:v1'

const TIPOS = new Set(['clientes', 'ajuste', 'servicio'])

/**
 * Adapta simulaciones guardadas con el formato anterior: los clientes nuevos con
 * un solo honorario pasan a usarlo en los tres tramos, y se descarta la fecha de
 * término. Un ajuste antiguo por porcentaje queda en $0 para que se revise el monto.
 */
export function normalizarEscenario(e: Record<string, unknown>): Escenario {
  const { hasta: _hasta, honorario, porcentaje, ...resto } = e
  void _hasta
  if (e.tipo === 'clientes' && !Array.isArray(e.honorarios)) {
    const h = Number(honorario) || 0
    return { ...resto, honorarios: [h, h, h] } as unknown as Escenario
  }
  if (e.tipo === 'ajuste' && typeof e.monto !== 'number') {
    const p = Number(porcentaje) || 0
    const ref = String(e.referencia ?? '').trim()
    return {
      ...resto,
      sentido: p < 0 ? 'rebaja' : 'aumento',
      monto: 0,
      referencia: `${ref ? `${ref} · ` : ''}antes ${p}%: ingresa el monto en pesos`,
    } as unknown as Escenario
  }
  return resto as unknown as Escenario
}

function leerGuardadas(): Escenario[] {
  try {
    const lista: unknown = JSON.parse(localStorage.getItem(CLAVE_SIMULACIONES) ?? '[]')
    if (!Array.isArray(lista)) return []
    return lista
      .filter((e) => !!e && typeof e === 'object' && typeof e.id === 'string' && TIPOS.has(e.tipo))
      .map(normalizarEscenario)
  } catch {
    return []
  }
}

let escenarios: Escenario[] = leerGuardadas()
const oyentes = new Set<() => void>()

function publicar(nuevos: Escenario[]) {
  escenarios = nuevos
  try {
    if (nuevos.length) localStorage.setItem(CLAVE_SIMULACIONES, JSON.stringify(nuevos))
    else localStorage.removeItem(CLAVE_SIMULACIONES)
  } catch {
    // Sin acceso al almacenamiento: se mantienen en memoria mientras la app esté abierta.
  }
  oyentes.forEach((o) => o())
}

// Mantiene sincronizadas otras pestañas abiertas de la aplicación.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (ev) => {
    if (ev.key !== CLAVE_SIMULACIONES) return
    escenarios = leerGuardadas()
    oyentes.forEach((o) => o())
  })
}

export const almacenSimulacion = {
  leer: () => escenarios,
  guardar: (lista: Escenario[]) => publicar(lista),
}

export function useSimulaciones(): Escenario[] {
  return useSyncExternalStore(
    (o) => {
      oyentes.add(o)
      return () => oyentes.delete(o)
    },
    () => escenarios,
  )
}
