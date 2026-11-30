import { useState, type FormEvent } from 'react'
import { Campo, Modal, boton, botonPeligro, botonPrimario, campo, tarjeta } from '../../components/ui'
import { formatoCLP } from '../../lib/formato'
import { MESES, etiquetaConcepto, type Periodo } from '../obligaciones/calculos'
import { sumarMeses } from '../obligaciones/servicios'
import { CONCEPTOS_SIMULABLES, HONORARIOS_CLIENTE_NUEVO, type Escenario, type Monto } from './calculos'
import { COLOR_SIMULADO } from './GraficoAnual'

const textoPeriodo = (p: Periodo) => `${MESES[p.mes - 1]} ${p.anio}`

/** Descripción corta de un escenario para la lista. */
function resumenEscenario(e: Escenario): string {
  if (e.tipo === 'clientes') {
    const [m1, m2, m3] = e.honorarios
    return `${e.cantidad} cliente${e.cantidad === 1 ? '' : 's'} desde ${textoPeriodo(e.desde)} · mes 1: ${formatoCLP(m1)}, mes 2: ${formatoCLP(m2)}, desde el mes 3: ${formatoCLP(m3)} por cliente`
  }
  if (e.tipo === 'ajuste')
    return `${e.sentido === 'aumento' ? 'Aumento' : 'Rebaja'} de ${formatoCLP(e.monto)} por cliente en honorarios desde ${textoPeriodo(e.desde)}`
  const fin = sumarMeses(e.primera, Math.max(1, e.cuotas) - 1)
  return `${etiquetaConcepto(e.concepto)}: ${e.cantidad} × ${formatoCLP(e.valor)} en ${e.cuotas} cuota${e.cuotas === 1 ? '' : 's'} (${textoPeriodo(e.primera)}${e.cuotas > 1 ? ` a ${textoPeriodo(fin)}` : ''})`
}

const TIPOS = { clientes: 'Clientes nuevos', ajuste: 'Aumento o rebaja de honorarios', servicio: 'Otros servicios' } as const

// ---------------------------------------------------------------------------
// Formulario
// ---------------------------------------------------------------------------

function SelectorPeriodo({ valor, onCambio, anios }: { valor: Periodo | null; onCambio: (p: Periodo | null) => void; anios: number[] }) {
  return (
    <div className="flex gap-2">
      <select
        className={campo}
        aria-label="Mes"
        value={valor?.mes ?? ''}
        onChange={(e) => onCambio(e.target.value ? { anio: valor?.anio ?? anios[1], mes: Number(e.target.value) } : null)}
      >
        {MESES.map((m, i) => (
          <option key={m} value={i + 1}>
            {m}
          </option>
        ))}
      </select>
      <select
        className={campo}
        aria-label="Año"
        value={valor?.anio ?? ''}
        disabled={!valor}
        onChange={(e) => valor && onCambio({ ...valor, anio: Number(e.target.value) })}
      >
        {!valor && <option value="">—</option>}
        {anios.map((a) => (
          <option key={a}>{a}</option>
        ))}
      </select>
    </div>
  )
}

const numero = (t: string) => Number(t.replace(/[^\d-]/g, '')) || 0

function FormularioEscenario({
  inicial,
  actual,
  onGuardar,
  onCerrar,
}: {
  inicial: Escenario | null
  actual: Periodo
  onGuardar: (e: Escenario) => void
  onCerrar: () => void
}) {
  const siguiente = sumarMeses(actual, 1)
  const anios = Array.from({ length: 6 }, (_, i) => actual.anio - 1 + i)
  const [tipo, setTipo] = useState<Escenario['tipo']>(inicial?.tipo ?? 'clientes')
  const [referencia, setReferencia] = useState(inicial?.referencia ?? '')
  const [cantidad, setCantidad] = useState(String(inicial && inicial.tipo !== 'ajuste' ? inicial.cantidad : 1))
  const [honorarios, setHonorarios] = useState<string[]>(
    (inicial?.tipo === 'clientes' ? inicial.honorarios : HONORARIOS_CLIENTE_NUEVO).map((h) => h.toLocaleString('es-CL')),
  )
  const [sentido, setSentido] = useState<'aumento' | 'rebaja'>(inicial?.tipo === 'ajuste' ? inicial.sentido : 'aumento')
  const [monto, setMonto] = useState(inicial?.tipo === 'ajuste' && inicial.monto ? inicial.monto.toLocaleString('es-CL') : '')
  const [desde, setDesde] = useState<Periodo | null>(inicial && inicial.tipo !== 'servicio' ? inicial.desde : inicial?.tipo === 'servicio' ? inicial.primera : siguiente)
  const [concepto, setConcepto] = useState(inicial?.tipo === 'servicio' ? inicial.concepto : 'FORMALIZACION')
  const [valor, setValor] = useState(String(inicial?.tipo === 'servicio' ? inicial.valor : ''))
  const [cuotas, setCuotas] = useState(String(inicial?.tipo === 'servicio' ? inicial.cuotas : 1))
  const [error, setError] = useState('')

  function guardar(ev: FormEvent) {
    ev.preventDefault()
    const id = inicial?.id ?? `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const ref = referencia.trim()
    if (!desde) return setError('Indica el mes de inicio.')
    const n = Math.round(numero(cantidad))
    if (tipo === 'clientes') {
      const [m1, m2, m3] = honorarios.map(numero)
      if (n <= 0) return setError('Indica la cantidad de clientes nuevos.')
      if (m1 < 0 || m2 < 0 || m3 <= 0) return setError('Indica los honorarios de cada tramo (el del mes 3 en adelante debe ser mayor que $0).')
      onGuardar({ id, tipo, referencia: ref, cantidad: n, desde, honorarios: [m1, m2, m3] })
    } else if (tipo === 'ajuste') {
      const m = numero(monto)
      if (m <= 0) return setError('Indica el monto del ajuste en pesos.')
      onGuardar({ id, tipo, referencia: ref, sentido, monto: m, desde })
    } else {
      const v = numero(valor)
      const c = Math.round(numero(cuotas))
      if (n <= 0 || v <= 0 || c <= 0 || c > 60) return setError('Indica cantidad, valor individual y entre 1 y 60 cuotas.')
      onGuardar({ id, tipo, referencia: ref, concepto, cantidad: n, valor: v, cuotas: c, primera: desde })
    }
  }

  return (
    <Modal titulo={inicial ? 'Editar simulación' : 'Agregar simulación'} subtitulo="Solo para proyectar: se guarda aparte y no afecta otros módulos." onCerrar={onCerrar}>
      <form onSubmit={guardar} className="grid gap-3">
        {!inicial && (
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-gris-claro p-1 text-sm" role="radiogroup" aria-label="Tipo de simulación">
            {(Object.keys(TIPOS) as (keyof typeof TIPOS)[]).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={tipo === t}
                onClick={() => setTipo(t)}
                className={`rounded-lg px-2 py-2 text-xs sm:text-sm ${tipo === t ? 'bg-white font-semibold text-azul shadow-sm' : 'text-tinta/70'}`}
              >
                {TIPOS[t]}
              </button>
            ))}
          </div>
        )}

        {tipo === 'servicio' && (
          <Campo titulo="Tipo de servicio">
            <select className={campo} value={concepto} onChange={(e) => setConcepto(e.target.value)}>
              {CONCEPTOS_SIMULABLES.map((c) => (
                <option key={c} value={c}>
                  {c === 'DECLARACION DE RENTA' ? 'Declaración de renta / Operación Renta' : etiquetaConcepto(c)}
                </option>
              ))}
            </select>
          </Campo>
        )}

        <Campo titulo="Nombre o referencia (opcional)">
          <input className={campo} value={referencia} onChange={(e) => setReferencia(e.target.value)} placeholder="Ej.: Campaña verano" />
        </Campo>

        {tipo === 'clientes' && (
          <div className="grid grid-cols-2 gap-3">
            <Campo titulo="Cantidad de clientes nuevos">
              <input className={campo} inputMode="numeric" value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
            </Campo>
          </div>
        )}
        {tipo === 'clientes' && (
          <div className="grid grid-cols-3 gap-3">
            {['Honorario mes 1', 'Honorario mes 2', 'Mes 3 en adelante'].map((t, i) => (
              <Campo key={t} titulo={t}>
                <input
                  className={campo}
                  inputMode="numeric"
                  value={honorarios[i]}
                  onChange={(e) => setHonorarios(honorarios.map((h, j) => (j === i ? e.target.value : h)))}
                />
              </Campo>
            ))}
          </div>
        )}

        {tipo === 'ajuste' && (
          <div className="grid grid-cols-2 gap-3">
            <Campo titulo="Tipo de ajuste">
              <select className={campo} value={sentido} onChange={(e) => setSentido(e.target.value as 'aumento' | 'rebaja')}>
                <option value="aumento">Aumento</option>
                <option value="rebaja">Rebaja</option>
              </select>
            </Campo>
            <Campo titulo="Monto del ajuste ($)">
              <input className={campo} inputMode="numeric" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder="5.000" />
            </Campo>
            <span className="col-span-2 -mt-1 block text-xs text-gris">
              Se suma o se resta al honorario de cada cliente con honorarios en el mes (registrados o proyectados). Una rebaja nunca deja un honorario bajo $0.
            </span>
          </div>
        )}

        {tipo === 'servicio' && (
          <div className="grid grid-cols-3 gap-3">
            <Campo titulo="Cantidad">
              <input className={campo} inputMode="numeric" value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
            </Campo>
            <Campo titulo="Valor individual">
              <input className={campo} inputMode="numeric" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="120.000" />
            </Campo>
            <Campo titulo="Cuotas">
              <input className={campo} inputMode="numeric" value={cuotas} onChange={(e) => setCuotas(e.target.value)} />
            </Campo>
          </div>
        )}

        <Campo titulo={tipo === 'servicio' ? 'Mes y año de la primera cuota' : tipo === 'clientes' ? 'Mes y año de inicio' : 'Mes y año desde el que se aplica'}>
          <SelectorPeriodo valor={desde} onCambio={setDesde} anios={anios} />
        </Campo>

        {error && <p className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={boton} onClick={onCerrar}>
            Cancelar
          </button>
          <button type="submit" className={botonPrimario}>
            {inicial ? 'Guardar cambios' : 'Agregar'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------

export function PanelSimulacion({
  escenarios,
  setEscenarios,
  total,
  anio,
  actual,
  onSalir,
}: {
  escenarios: Escenario[]
  setEscenarios: (e: Escenario[]) => void
  total: Monto
  anio: number
  actual: Periodo
  onSalir: () => void
}) {
  const [editando, setEditando] = useState<Escenario | 'nuevo' | null>(escenarios.length ? null : 'nuevo')

  return (
    <section className={`${tarjeta} mt-4 border-2 border-dashed p-4`} style={{ borderColor: COLOR_SIMULADO }} aria-label="Simulador de ingresos">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: COLOR_SIMULADO }}>
            <span className="rounded-full px-2 py-0.5 text-xs text-white" style={{ background: COLOR_SIMULADO }}>
              Modo simulación
            </span>
            Simulador de ingresos
          </p>
          <p className="mt-0.5 text-xs text-gris">Se guarda aparte y nunca modifica clientes, obligaciones, servicios, facturación o pagos.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={botonPrimario} style={{ background: COLOR_SIMULADO }} onClick={() => setEditando('nuevo')}>
            + Agregar simulación
          </button>
          <button type="button" className={boton} onClick={() => {
              const n = escenarios.length
              if (confirm(`¿Eliminar ${n === 1 ? 'la simulación guardada' : `las ${n} simulaciones guardadas`}?\n\nEsta acción no se puede deshacer. Los datos oficiales no se modifican.`))
                setEscenarios([])
            }}
            disabled={!escenarios.length}
          >
            Limpiar simulación
          </button>
          <button type="button" className={boton} onClick={onSalir}>
            Salir de simulación
          </button>
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <div className="rounded-xl bg-gris-claro px-3 py-2">
          <p className="text-xs text-gris">Proyección original {anio}</p>
          <p className="text-lg font-semibold tabular-nums text-azul">{formatoCLP(total.total - total.simulado)}</p>
        </div>
        <div className="rounded-xl px-3 py-2" style={{ background: '#2F8F7B14' }}>
          <p className="text-xs text-gris">Diferencia por simulación</p>
          <p className="text-lg font-semibold tabular-nums" style={{ color: COLOR_SIMULADO }}>
            {total.simulado > 0 ? '+' : ''}
            {formatoCLP(total.simulado)}
          </p>
        </div>
        <div className="rounded-xl bg-rosado px-3 py-2">
          <p className="text-xs text-azul-oscuro/70">Total con simulación</p>
          <p className="text-lg font-semibold tabular-nums text-azul-oscuro">{formatoCLP(total.total)}</p>
        </div>
      </div>

      {escenarios.length > 0 ? (
        <ul className="mt-3 divide-y divide-black/5 text-sm">
          {escenarios.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-2 py-2">
              <span className="min-w-0 flex-1">
                <b className="block">
                  {TIPOS[e.tipo]}
                  {e.referencia && <span className="font-normal text-gris"> · {e.referencia}</span>}
                </b>
                <span className="text-xs text-tinta/70">{resumenEscenario(e)}</span>
              </span>
              <button type="button" className={`${boton} py-1 text-xs`} onClick={() => setEditando(e)}>
                Editar
              </button>
              <button type="button" className={`${botonPeligro} py-1 text-xs`} onClick={() => setEscenarios(escenarios.filter((x) => x.id !== e.id))}>
                Eliminar
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-gris">Sin simulaciones. Agrega clientes nuevos, un ajuste de honorarios u otros servicios.</p>
      )}

      {editando && (
        <FormularioEscenario
          inicial={editando === 'nuevo' ? null : editando}
          actual={actual}
          onCerrar={() => setEditando(null)}
          onGuardar={(e) => {
            setEscenarios(escenarios.some((x) => x.id === e.id) ? escenarios.map((x) => (x.id === e.id ? e : x)) : [...escenarios, e])
            setEditando(null)
          }}
        />
      )}
    </section>
  )
}
