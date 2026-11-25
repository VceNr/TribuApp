import { useState } from 'react'
import { formatoCLP } from '../../lib/formato'
import { original, porRecibir, type MesProyectado } from './calculos'

/** Colores validados para daltonismo y contraste (azul de marca + terracota). */
export const COLOR_RECIBIDO = '#32508C'
export const COLOR_POR_RECIBIR = '#C9744F'
/** Lo proyectado usa el mismo terracota con rayas, para distinguirlo sin depender solo del color. */
export const FONDO_PROYECTADO = `repeating-linear-gradient(135deg, ${COLOR_POR_RECIBIR} 0 3px, #ffffff 3px 6px)`
/** Simulación: verde azulado, con borde punteado para no confundirlo con ingresos reales. */
export const COLOR_SIMULADO = '#2F8F7B'
export const FONDO_REBAJA = `repeating-linear-gradient(45deg, ${COLOR_SIMULADO} 0 2px, rgba(255,255,255,.75) 2px 6px)`

interface Props {
  meses: MesProyectado[]
  /** Mes actual dentro del año mostrado (para resaltarlo), o 0 si es otro año. */
  mesActual: number
  simulacion?: boolean
  /** Al hacer clic en una barra. */
  onMes?: (mes: number) => void
}

const ALTO = 190

export type TipoMuestra = 'recibido' | 'pendiente' | 'proyectado' | 'simulado'

export function Muestra({ tipo }: { tipo: TipoMuestra }) {
  const estilo =
    tipo === 'recibido'
      ? { background: COLOR_RECIBIDO }
      : tipo === 'pendiente'
        ? { background: COLOR_POR_RECIBIR }
        : tipo === 'proyectado'
          ? { background: FONDO_PROYECTADO, border: `1px solid ${COLOR_POR_RECIBIR}` }
          : { background: COLOR_SIMULADO, outline: `1px dashed ${COLOR_SIMULADO}`, outlineOffset: 1 }
  return <i className="inline-block size-3 shrink-0 rounded-sm" style={estilo} aria-hidden="true" />
}

/** Ingresos por mes: recibido, pendiente de cobro, proyectado y simulado, apilados. */
export function GraficoAnual({ meses, mesActual, simulacion = false, onMes }: Props) {
  const [sobre, setSobre] = useState<number | null>(null)
  const maximo = Math.max(1, ...meses.map((m) => Math.max(original(m.total), m.total.total)))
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
        {simulacion && (
          <span className="flex items-center gap-1.5 font-medium" style={{ color: COLOR_SIMULADO }}>
            <Muestra tipo="simulado" /> Simulado
          </span>
        )}
        <span className="min-h-4 w-full text-tinta sm:ml-auto sm:w-auto" role="status">
          {activo &&
            `${activo.nombre}: ${formatoCLP(activo.total.total)} · recibido ${formatoCLP(activo.total.recibido)} · por recibir ${formatoCLP(porRecibir(activo.total))}${
              activo.total.simulado ? ` · simulado ${formatoCLP(activo.total.simulado)}` : ''
            }`}
        </span>
      </figcaption>

      <div className="mt-3 flex items-end gap-1 border-b border-black/15 sm:gap-2" style={{ height: ALTO }}>
        {meses.map((m) => {
          const t = m.total
          const reales = [
            { clave: 'recibido', alto: alto(t.recibido), estilo: { background: COLOR_RECIBIDO } },
            { clave: 'pendiente', alto: alto(t.pendiente), estilo: { background: COLOR_POR_RECIBIR } },
            { clave: 'proyectado', alto: alto(t.proyectado), estilo: { background: FONDO_PROYECTADO, border: `1px solid ${COLOR_POR_RECIBIR}` } },
          ].filter((s) => s.alto > 0)
          const altoReal = reales.reduce((s, x) => s + x.alto, 0) + Math.max(0, reales.length - 1) * 2
          const suma = t.simulado > 0 ? alto(t.simulado) : 0
          // Una rebaja simulada se marca sobre la parte superior de la barra real.
          const resta = t.simulado < 0 ? Math.min(altoReal, alto(-t.simulado)) : 0
          let base = 0
          return (
            <div
              key={m.mes}
              tabIndex={0}
              role={onMes ? 'button' : undefined}
              aria-label={`${m.nombre}: total ${formatoCLP(t.total)}, recibido ${formatoCLP(t.recibido)}, pendiente ${formatoCLP(t.pendiente)}, proyectado ${formatoCLP(t.proyectado)}${
                t.simulado ? `, simulado ${formatoCLP(t.simulado)}` : ''
              }`}
              onMouseEnter={() => setSobre(m.mes)}
              onMouseLeave={() => setSobre(null)}
              onFocus={() => setSobre(m.mes)}
              onBlur={() => setSobre(null)}
              onClick={() => onMes?.(m.mes)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onMes && (e.preventDefault(), onMes(m.mes))}
              className={`relative h-full min-w-0 flex-1 rounded-t ${onMes ? 'cursor-pointer' : ''} ${sobre === m.mes ? 'bg-gris-claro' : ''}`}
            >
              <div className="absolute inset-x-0 bottom-0 mx-auto w-3/5 max-w-10">
                {reales.map((s, i) => {
                  const bottom = base
                  base += s.alto + 2
                  return (
                    <span
                      key={s.clave}
                      className={`absolute inset-x-0 ${i === reales.length - 1 && !suma ? 'rounded-t' : ''}`}
                      style={{ bottom, height: s.alto, ...s.estilo }}
                    />
                  )
                })}
                {suma > 0 && (
                  <span
                    className="absolute inset-x-0 rounded-t"
                    style={{ bottom: altoReal + (reales.length ? 2 : 0), height: suma, background: COLOR_SIMULADO, outline: `1px dashed ${COLOR_SIMULADO}`, outlineOffset: 1 }}
                  />
                )}
                {resta > 0 && (
                  <span
                    className="absolute inset-x-0"
                    style={{ bottom: altoReal - resta, height: resta, background: FONDO_REBAJA, outline: `1px dashed ${COLOR_SIMULADO}` }}
                  />
                )}
              </div>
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
