import { useState } from 'react'
import { formatoCLP } from '../../lib/formato'
import type { MesProyectado } from './calculos'

/** Colores validados para daltonismo y contraste (azul de marca + terracota). */
export const COLOR_RECIBIDO = '#32508C'
export const COLOR_POR_RECIBIR = '#C9744F'
/** Lo proyectado usa el mismo terracota con rayas, para distinguirlo sin depender solo del color. */
export const FONDO_PROYECTADO = `repeating-linear-gradient(135deg, ${COLOR_POR_RECIBIR} 0 3px, #ffffff 3px 6px)`

interface Props {
  meses: MesProyectado[]
  /** Mes actual dentro del año mostrado (para resaltarlo), o 0 si es otro año. */
  mesActual: number
}

const ALTO = 190

export function Muestra({ tipo }: { tipo: 'recibido' | 'pendiente' | 'proyectado' }) {
  const estilo =
    tipo === 'recibido'
      ? { background: COLOR_RECIBIDO }
      : tipo === 'pendiente'
        ? { background: COLOR_POR_RECIBIR }
        : { background: FONDO_PROYECTADO, border: `1px solid ${COLOR_POR_RECIBIR}` }
  return <i className="inline-block size-3 shrink-0 rounded-sm" style={estilo} aria-hidden="true" />
}

/** Ingresos por mes: recibido, pendiente de cobro y proyectado, apilados. */
export function GraficoAnual({ meses, mesActual }: Props) {
  const [sobre, setSobre] = useState<number | null>(null)
  const maximo = Math.max(1, ...meses.map((m) => m.total.total))
  const activo = meses.find((m) => m.mes === sobre)
  const alto = (n: number) => (n > 0 ? Math.max(2, Math.round((n / maximo) * (ALTO - 24))) : 0)

  return (
    <figure>
      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-tinta/80">
        <span className="flex items-center gap-1.5">
          <Muestra tipo="recibido" /> Recibido
        </span>
        <span className="flex items-center gap-1.5">
          <Muestra tipo="pendiente" /> Pendiente de cobro
        </span>
        <span className="flex items-center gap-1.5">
          <Muestra tipo="proyectado" /> Proyectado
        </span>
        <span className="min-h-4 w-full text-tinta sm:ml-auto sm:w-auto" role="status">
          {activo &&
            `${activo.nombre}: ${formatoCLP(activo.total.total)} · recibido ${formatoCLP(activo.total.recibido)} · por recibir ${formatoCLP(activo.total.pendiente + activo.total.proyectado)}`}
        </span>
      </figcaption>

      <div className="mt-3 flex items-end gap-1 border-b border-black/15 sm:gap-2" style={{ height: ALTO }}>
        {meses.map((m) => {
          const t = m.total
          const segmentos = [
            { clave: 'proyectado', alto: alto(t.proyectado), estilo: { background: FONDO_PROYECTADO, border: `1px solid ${COLOR_POR_RECIBIR}` } },
            { clave: 'pendiente', alto: alto(t.pendiente), estilo: { background: COLOR_POR_RECIBIR } },
            { clave: 'recibido', alto: alto(t.recibido), estilo: { background: COLOR_RECIBIDO } },
          ].filter((s) => s.alto > 0)
          return (
            <div
              key={m.mes}
              tabIndex={0}
              aria-label={`${m.nombre}: total ${formatoCLP(t.total)}, recibido ${formatoCLP(t.recibido)}, pendiente ${formatoCLP(t.pendiente)}, proyectado ${formatoCLP(t.proyectado)}`}
              onMouseEnter={() => setSobre(m.mes)}
              onMouseLeave={() => setSobre(null)}
              onFocus={() => setSobre(m.mes)}
              onBlur={() => setSobre(null)}
              className={`flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-t ${sobre === m.mes ? 'bg-gris-claro' : ''}`}
            >
              {segmentos.map((s, i) => (
                <span
                  key={s.clave}
                  className={`w-3/5 max-w-10 ${i === 0 ? 'rounded-t' : ''}`}
                  style={{ height: s.alto, marginBottom: i < segmentos.length - 1 ? 2 : 0, ...s.estilo }}
                />
              ))}
            </div>
          )
        })}
      </div>
      <div className="mt-1 flex gap-1 sm:gap-2">
        {meses.map((m) => (
          <span
            key={m.mes}
            className={`min-w-0 flex-1 text-center text-[10px] sm:text-xs ${m.mes === mesActual ? 'font-semibold text-azul' : 'text-gris'}`}
          >
            {m.nombre.slice(0, 3)}
          </span>
        ))}
      </div>
    </figure>
  )
}
