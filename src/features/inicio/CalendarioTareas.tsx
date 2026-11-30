import { useMemo, useState } from 'react'
import { botonPrimario, campo } from '../../components/ui'
import type { Ejecutar } from '../../datos/useDatos'
import { formatoFecha } from '../../lib/formato'
import type { Recordatorio } from '../../types/datos'
import { MESES } from '../obligaciones/calculos'
import { eliminarRecordatorio, guardarRecordatorio, marcarRecordatorio } from './acciones'
import { diasDelCalendario, tareasPorDia } from './calculos'

const SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const flecha = 'grid size-7 shrink-0 place-items-center rounded-full text-azul hover:bg-azul/10'
const selector = 'rounded-md border border-black/10 bg-white px-1.5 py-1 text-xs font-medium text-azul focus:border-azul focus:outline-none'

interface Props {
  tareas: Recordatorio[]
  hoy: string
  ejecutar: Ejecutar
}

/**
 * Agenda personal: un calendario mensual compacto con tareas propias por día.
 * Las tareas se guardan aparte (recordatorios) y no tocan obligaciones ni
 * registros de clientes.
 */
export function CalendarioTareas({ tareas, hoy, ejecutar }: Props) {
  const [vista, setVista] = useState({ anio: Number(hoy.slice(0, 4)), mes: Number(hoy.slice(5, 7)) })
  const [dia, setDia] = useState(hoy)
  const [texto, setTexto] = useState('')
  const [editando, setEditando] = useState<{ id: string; texto: string; fecha: string } | null>(null)

  const celdas = useMemo(() => diasDelCalendario(vista.anio, vista.mes), [vista])
  const porDia = useMemo(() => tareasPorDia(tareas), [tareas])
  const delDia = tareas
    .filter((t) => t.fecha === dia)
    .sort((a, b) => Number(a.hecho) - Number(b.hecho) || a.creado_en.localeCompare(b.creado_en))
  const anioHoy = Number(hoy.slice(0, 4))
  const anios = [...new Set([anioHoy - 1, anioHoy, anioHoy + 1, anioHoy + 2, vista.anio])].sort()

  const mover = (n: number) => {
    const i = vista.anio * 12 + (vista.mes - 1) + n
    setVista({ anio: Math.floor(i / 12), mes: (i % 12) + 1 })
  }
  const irAHoy = () => {
    setVista({ anio: anioHoy, mes: Number(hoy.slice(5, 7)) })
    setDia(hoy)
  }

  async function agregar() {
    if (!texto.trim()) return
    if (await ejecutar(() => guardarRecordatorio({ texto, fecha: dia, empresa_id: null }), 'Tarea agregada')) setTexto('')
  }

  async function guardarEdicion() {
    if (!editando) return
    const t = tareas.find((x) => x.id === editando.id)
    if (!t) return setEditando(null)
    const ok = await ejecutar(
      () => guardarRecordatorio({ id: t.id, texto: editando.texto, fecha: editando.fecha, empresa_id: t.empresa_id }),
      editando.fecha !== t.fecha ? `Tarea reprogramada para el ${formatoFecha(editando.fecha)}` : 'Tarea actualizada',
    )
    if (ok) setEditando(null)
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-1">
        <button type="button" className={flecha} onClick={() => mover(-1)} aria-label="Mes anterior">
          ‹
        </button>
        <div className="flex min-w-0 flex-wrap items-center justify-center gap-1">
          <select aria-label="Mes del calendario" className={selector} value={vista.mes} onChange={(e) => setVista({ ...vista, mes: Number(e.target.value) })}>
            {MESES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select aria-label="Año del calendario" className={selector} value={vista.anio} onChange={(e) => setVista({ ...vista, anio: Number(e.target.value) })}>
            {anios.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <button type="button" onClick={irAHoy} className="rounded-full px-2 py-1 text-xs text-azul hover:bg-azul/10">
            Hoy
          </button>
        </div>
        <button type="button" className={flecha} onClick={() => mover(1)} aria-label="Mes siguiente">
          ›
        </button>
      </div>

      <div className="mt-2 grid grid-cols-7 gap-0.5 text-center text-xs" role="grid" aria-label={`Calendario de ${MESES[vista.mes - 1]} ${vista.anio}`}>
        {SEMANA.map((d, i) => (
          <span key={i} className="py-1 text-[11px] font-medium text-gris">
            {d}
          </span>
        ))}
        {celdas.map((f, i) => {
          if (!f) return <span key={`v${i}`} />
          const info = porDia.get(f)
          const elegido = f === dia
          return (
            <button
              key={f}
              type="button"
              onClick={() => setDia(f)}
              aria-pressed={elegido}
              aria-label={`${formatoFecha(f)}${info?.pendientes ? `, ${info.pendientes} tarea${info.pendientes === 1 ? '' : 's'} pendiente${info.pendientes === 1 ? '' : 's'}` : ''}`}
              className={`relative mx-auto grid aspect-square w-full max-w-8 place-items-center rounded-full tabular-nums transition-colors ${
                elegido ? 'bg-azul font-semibold text-white' : f === hoy ? 'font-semibold text-azul ring-1 ring-azul/40' : 'text-tinta hover:bg-gris-claro'
              }`}
            >
              {Number(f.slice(8, 10))}
              {info?.pendientes ? (
                <i className={`absolute bottom-0.5 size-1.5 rounded-full ${elegido ? 'bg-rosado' : 'bg-[#C9744F]'}`} aria-hidden="true" />
              ) : info?.hechas ? (
                <i className={`absolute bottom-0.5 size-1 rounded-full ${elegido ? 'bg-white/70' : 'bg-gris/60'}`} aria-hidden="true" />
              ) : null}
            </button>
          )
        })}
      </div>

      <div className="mt-3 border-t border-black/5 pt-3">
        <p className="text-xs font-semibold text-tinta/80">{formatoFecha(dia)}</p>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            agregar()
          }}
        >
          <input
            className={`${campo} py-1.5 text-sm`}
            placeholder="Nueva tarea…"
            aria-label="Nueva tarea"
            maxLength={200}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
          <button type="submit" className={`${botonPrimario} px-3 py-1.5`} disabled={!texto.trim()}>
            Agregar
          </button>
        </form>

        <ul className="mt-2 divide-y divide-black/5 text-sm">
          {delDia.map((t) =>
            editando?.id === t.id ? (
              <li key={t.id} className="space-y-2 py-2">
                <input
                  className={`${campo} py-1.5 text-sm`}
                  aria-label="Texto de la tarea"
                  value={editando.texto}
                  onChange={(e) => setEditando({ ...editando, texto: e.target.value })}
                  autoFocus
                />
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs text-gris">
                    Fecha{' '}
                    <input
                      type="date"
                      aria-label="Reprogramar tarea"
                      className="rounded border border-black/15 px-2 py-1 text-xs text-tinta"
                      value={editando.fecha}
                      onChange={(e) => setEditando({ ...editando, fecha: e.target.value })}
                    />
                  </label>
                  <span className="flex-1" />
                  <button type="button" className="text-xs text-gris underline" onClick={() => setEditando(null)}>
                    Cancelar
                  </button>
                  <button type="button" className={`${botonPrimario} px-3 py-1 text-xs`} onClick={guardarEdicion}>
                    Guardar
                  </button>
                </div>
              </li>
            ) : (
              <li key={t.id} className="flex items-start gap-2 py-2">
                <input
                  type="checkbox"
                  className="mt-1 accent-[#32508C]"
                  aria-label={`Marcar como completada: ${t.texto}`}
                  checked={t.hecho}
                  onChange={(e) => ejecutar(() => marcarRecordatorio({ recordatorios: tareas }, t.id, e.target.checked), e.target.checked ? 'Tarea completada' : 'Tarea pendiente')}
                />
                <span className={`min-w-0 flex-1 break-words ${t.hecho ? 'text-gris line-through' : ''}`}>{t.texto}</span>
                <button type="button" className="text-xs text-azul underline" onClick={() => setEditando({ id: t.id, texto: t.texto, fecha: t.fecha })}>
                  Editar
                </button>
                <button
                  type="button"
                  className="text-xs text-gris underline"
                  onClick={() => confirm(`¿Eliminar la tarea «${t.texto}»?`) && ejecutar(() => eliminarRecordatorio(t.id), 'Tarea eliminada')}
                >
                  Eliminar
                </button>
              </li>
            ),
          )}
          {delDia.length === 0 && <li className="py-2 text-xs text-gris">Sin tareas para este día.</li>}
        </ul>
      </div>
    </div>
  )
}
