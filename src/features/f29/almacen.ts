import { useSyncExternalStore } from 'react'
import { periodoChile, type Periodo } from '../obligaciones/calculos'
import type { Proyeccion } from './calculos'

/**
 * Memoria de sesión de las proyecciones F29. Vive solo en memoria: se conserva
 * al cambiar de pantalla y se pierde al recargar o cerrar la aplicación.
 * No hay historial: nada se escribe en el navegador ni en la base de datos.
 */
interface Estado {
  periodo: Periodo
  /** Proyección en curso por id de empresa. */
  proyecciones: Record<string, Proyeccion>
}

let estado: Estado = { periodo: periodoChile(), proyecciones: {} }
const oyentes = new Set<() => void>()

function publicar(nuevo: Estado) {
  estado = nuevo
  oyentes.forEach((o) => o())
}

export const almacenF29 = {
  leer: () => estado,
  guardar(empresaId: string, p: Proyeccion) {
    publicar({ ...estado, proyecciones: { ...estado.proyecciones, [empresaId]: p } })
  },
  quitar(empresaId: string) {
    const proyecciones = { ...estado.proyecciones }
    delete proyecciones[empresaId]
    publicar({ ...estado, proyecciones })
  },
  /** Cambiar de período descarta todas las proyecciones en curso. */
  iniciarPeriodo(periodo: Periodo) {
    publicar({ periodo, proyecciones: {} })
  },
}

export function useF29(): Estado {
  return useSyncExternalStore(
    (o) => {
      oyentes.add(o)
      return () => oyentes.delete(o)
    },
    () => estado,
  )
}
