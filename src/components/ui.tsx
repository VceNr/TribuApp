import { useEffect, type ReactNode } from 'react'
import {
  ESTADOS_F29,
  ESTADOS_OBLIGACION,
  ESTADOS_TAREA,
  type EstadoF29,
  type EstadoObligacion,
  type EstadoTarea,
} from '../types/datos'
import { tipoDeAviso } from '../lib/avisos'

export const boton =
  'rounded-lg border border-black/15 bg-white px-3 py-2 text-sm hover:bg-gris-claro disabled:opacity-50'
export const botonPrimario =
  'rounded-lg bg-azul px-3 py-2 text-sm font-semibold text-white hover:bg-azul-oscuro disabled:opacity-50'
export const botonPeligro =
  'rounded-lg border border-red-200 bg-white px-3 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50'
export const campo =
  'w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm focus:border-azul focus:outline-none'
/** Igual que `campo`, pero del ancho de su contenido (filtros y selectores en línea). */
export const campoCorto = campo.replace('w-full ', '')
export const etiqueta = 'block text-xs font-medium text-gris'
export const tarjeta = 'rounded-xl bg-white shadow-sm'

const COLOR_ESTADO: Record<EstadoObligacion, string> = {
  no_enviado: 'bg-gris-claro text-tinta/70',
  enviado: 'bg-rosado text-azul-oscuro',
  pagado: 'bg-emerald-100 text-emerald-800',
}

export function InsigniaEstado({ estado }: { estado: EstadoObligacion }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${COLOR_ESTADO[estado]}`}>
      {ESTADOS_OBLIGACION[estado]}
    </span>
  )
}

/** Semáforo del F29: pendiente rosado, enviado verde, no corresponde gris. */
export const COLOR_F29: Record<EstadoF29, string> = {
  pendiente: 'bg-rosado text-azul-oscuro',
  enviado: 'bg-emerald-100 text-emerald-800',
  no_corresponde: 'bg-gris-claro text-tinta/60',
}

export function InsigniaF29({ estado }: { estado: EstadoF29 }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${COLOR_F29[estado]}`}>
      {ESTADOS_F29[estado]}
    </span>
  )
}

/** Semáforo de tareas: pendiente rosado, en proceso amarillo, completado verde, no corresponde gris. */
export const COLOR_TAREA: Record<EstadoTarea, string> = {
  pendiente: 'bg-rosado text-azul-oscuro',
  en_proceso: 'bg-amber-100 text-amber-900',
  completado: 'bg-emerald-100 text-emerald-800',
  no_corresponde: 'bg-gris-claro text-tinta/60',
}
export { ESTADOS_TAREA }

/** Barra de avance con su porcentaje. */
export function BarraAvance({ porcentaje, etiqueta: texto }: { porcentaje: number; etiqueta?: string }) {
  const p = Math.max(0, Math.min(100, Math.round(porcentaje)))
  return (
    <div className="flex items-center gap-2" title={texto}>
      <div
        className="h-2 min-w-16 flex-1 overflow-hidden rounded-full bg-gris-claro"
        role="progressbar"
        aria-valuenow={p}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={texto ?? 'Avance'}
      >
        <div className={`h-full rounded-full ${p === 100 ? 'bg-emerald-500' : 'bg-azul'}`} style={{ width: `${p}%` }} />
      </div>
      <span className="w-9 text-right text-xs tabular-nums text-tinta/80">{p}%</span>
    </div>
  )
}

export function Campo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <label className={etiqueta}>
      {titulo}
      <div className="mt-1 text-sm font-normal text-tinta">{children}</div>
    </label>
  )
}

export function Metrica({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <article className={`${tarjeta} p-4`}>
      <p className="text-xs text-gris">{titulo}</p>
      <p className="mt-1 text-xl font-semibold text-azul">{valor}</p>
    </article>
  )
}

interface ModalProps {
  titulo: string
  subtitulo?: string
  onCerrar: () => void
  ancho?: string
  children: ReactNode
}

export function Modal({ titulo, subtitulo, onCerrar, ancho = 'max-w-lg', children }: ModalProps) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [onCerrar])

  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-black/40 p-3 md:p-8">
      <section role="dialog" aria-modal="true" aria-label={titulo} className={`w-full ${ancho} rounded-2xl bg-white p-5 shadow-xl`}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-azul">{titulo}</h2>
            {subtitulo && <p className="text-sm text-gris">{subtitulo}</p>}
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className={boton}>
            ✕
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}

/** Notificación flotante con el diseño de siempre; se cierra al presionarla. */
export function Aviso({ texto, onCerrar }: { texto: string; onCerrar: () => void }) {
  if (!texto) return null
  const error = tipoDeAviso(texto) === 'error'
  return (
    <button
      type="button"
      onClick={onCerrar}
      role={error ? 'alert' : 'status'}
      aria-label={error ? `${texto}. Presiona para cerrar` : undefined}
      className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-tinta px-4 py-2 text-sm text-white shadow-lg md:bottom-6"
    >
      {texto}
      {error && (
        <span className="ml-2 opacity-70" aria-hidden="true">
          ✕
        </span>
      )}
    </button>
  )
}
