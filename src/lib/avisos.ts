import { useCallback, useEffect, useState } from 'react'

/**
 * Notificaciones emergentes de toda la app. Solo hay una a la vez: la nueva
 * reemplaza a la anterior, así no se acumulan.
 * - Éxito (✅): se va sola a los 3 segundos.
 * - Informativas y advertencias: a los 4 segundos.
 * - Carga («Guardando…», «Procesando…»): sin tiempo; la reemplaza el resultado.
 * - Error (❌ o «No se pudo…»): se cierra a mano y, si no, a los 10 segundos.
 */
export type TipoAviso = 'exito' | 'info' | 'carga' | 'error'

export const DURACION_AVISO: Record<TipoAviso, number | null> = { exito: 3000, info: 4000, carga: null, error: 10000 }

export function tipoDeAviso(texto: string): TipoAviso {
  const t = texto.trim()
  if (t.startsWith('✅')) return 'exito'
  if (t.startsWith('❌') || /^(no se pudo|no se pudieron|error|el navegador (bloqueó|no autorizó))/i.test(t)) return 'error'
  if (/(…|\.\.\.)$/.test(t)) return 'carga'
  return 'info'
}

/** Estado de un aviso con cierre automático según su tipo. */
export function useAviso() {
  const [estado, setEstado] = useState({ texto: '', n: 0 })
  // Cada aviso nuevo (aunque repita el texto) reinicia su tiempo.
  const setAviso = useCallback((texto: string) => setEstado((e) => ({ texto, n: e.n + 1 })), [])

  useEffect(() => {
    if (!estado.texto) return
    const ms = DURACION_AVISO[tipoDeAviso(estado.texto)]
    if (ms === null) return
    const t = setTimeout(() => setEstado((e) => (e.n === estado.n ? { ...e, texto: '' } : e)), ms)
    return () => clearTimeout(t)
  }, [estado])

  return [estado.texto, setAviso] as const
}
