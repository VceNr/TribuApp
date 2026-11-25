import { useState, type FormEvent } from 'react'
import { Campo, Modal, boton, botonPeligro, botonPrimario, campo, tarjeta } from '../../components/ui'
import { formatoCLP } from '../../lib/formato'
import { MESES, etiquetaConcepto, type Periodo } from '../obligaciones/calculos'
import { sumarMeses } from '../obligaciones/servicios'
import { CONCEPTOS_SIMULABLES, type Escenario, type Monto } from './calculos'
import { COLOR_SIMULADO } from './GraficoAnual'

const textoPeriodo = (p: Periodo) => `${MESES[p.mes - 1]} ${p.anio}`

/** Descripción corta de un escenario para la lista. */
function resumenEscenario(e: Escenario): string {
  if (e.tipo === 'clientes')
    return `${e.cantidad} cliente${e.cantidad === 1 ? '' : 's'} × ${formatoCLP(e.honorario)} mensual = ${formatoCLP(e.cantidad * e.honorario)} desde ${textoPeriodo(e.desde)}${e.hasta ? ` hasta ${textoPeriodo(e.hasta)}` : ''}`
  if (e.tipo === 'ajuste')
    return `${e.porcentaje > 0 ? 'Aumento' : 'Rebaja'} de ${Math.abs(e.porcentaje)}% en honorarios desde ${textoPeriodo(e.desde)}${e.hasta ? ` hasta ${textoPeriodo(e.hasta)}` : ''}`
  const fin = sumarMeses(e.primera, Math.max(1, e.cuotas) - 1)
  return `${etiquetaConcepto(e.concepto)}: ${e.cantidad} × ${formatoCLP(e.valor)} en ${e.cuotas} cuota${e.cuotas === 1 ? '' : 's'} (${textoPeriodo(e.primera)}${e.cuotas > 1 ? ` a ${textoPeriodo(fin)}` : ''})`
}

const TIPOS = { clientes: 'Clientes nuevos', ajuste: 'Aumento o rebaja de honorarios', servicio: 'Otros servicios' } as const

// ---------------------------------------------------------------------------
// Formulario
// ---------------------------------------------------------------------------

function SelectorPeriodo({ valor, onCambio, anios, opcional }: { valor: Periodo | null; onCambio: (p: Periodo | null) => void; anios: number[]; opcional?: boolean }) {
  return (
    <div className="flex gap-2">
      <select
        className={campo}
        aria-label="Mes"
        value={valor?.mes ?? ''}
        onChange={(e) => onCambio(e.target.value ? { anio: valor?.anio ?? anios[1], mes: Number(e.target.value) } : null)}
      >
        {opcional && <option value="">Sin término</option>}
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
  const [honorario, setHonorario] = useState(String(inicial?.tipo === 'clientes' ? inicial.honorario : ''))
  const [porcentaje, setPorcentaje] = useState(String(inicial?.tipo === 'ajuste' ? inicial.porcentaje : 10))
  const [desde, setDesde] = useState<Periodo | null>(inicial && inicial.tipo !== 'servicio' ? inicial.desde : inicial?.tipo === 'servicio' ? inicial.primera : siguiente)
  const [hasta, setHasta] = useState<Periodo | null>(inicial && inicial.tipo !== 'servicio' ? inicial.hasta : null)
  const [concepto, setConcepto] = useState(inicial?.tipo === 'servicio' ? inicial.concepto : 'FORMALIZACION')
  const [valor, setValor] = useState(String(inicial?.tipo === 'servicio' ? inicial.valor : ''))
  const [cuotas, setCuotas] = useState(String(inicial?.tipo === 'servicio' ? inicial.cuotas : 1))
  const [error, setError] = useState('')

  function guardar(ev: FormEvent) {
    ev.preventDefault()
    const id = inicial?.id ?? `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const ref = referencia.trim()
    if (!desde) return setError('Indica el mes de inicio.')
    if (hasta && hasta.anio * 12 + hasta.mes < desde.anio * 12 + desde.mes) return setError('El mes de término debe ser posterior al de inicio.')
    const n = Math.round(numero(cantidad))
    if (tipo === 'clientes') {
      const h = numero(honorario)
      if (n <= 0 || h <= 0) return setError('Indica la cantidad de clientes y su honorario mensual.')
      onGuardar({ id, tipo, referencia: ref, cantidad: n, honorario: h, desde, hasta })
    } else if (tipo === 'ajuste') {
      const p = Number(porcentaje.replace(',', '.'))
      if (!p || p < -100) return setError('Indica un porcentaje distinto de 0 (negativo para una rebaja, mínimo −100).')
      onGuardar({ id, tipo, referencia: ref, porcentaje: p, desde, hasta })
    } else {
      const v = numero(valor)
      const c = Math.round(numero(cuotas))
      if (n <= 0 || v <= 0 || c <= 0 || c > 60) return setError('Indica cantidad, valor individual y entre 1 y 60 cuotas.')
      onGuardar({ id, tipo, referencia: ref, concepto, cantidad: n, valor: v, cuotas: c, primera: desde })
    }
  }

  return (
    <Modal titulo={inicial ? 'Editar simulación' : 'Agregar simulación'} subtitulo="Solo para experimentar: no se guarda ni afecta otros módulos." onCerrar={onCerrar}>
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
            <Campo titulo="Honorario mensual por cliente">
              <input className={campo} inputMode="numeric" value={honorario} onChange={(e) => setHonorario(e.target.value)} placeholder="30.000" />
            </Campo>
          </div>
        )}

        {tipo === 'ajuste' && (
          <Campo titulo="Porcentaje (negativo para una rebaja)">
            <input className={campo} inputMode="decimal" value={porcentaje} onChange={(e) => setPorcentaje(e.target.value)} />
            <span className="mt-1 block text-xs text-gris">Se aplica sobre los honorarios oficiales de cada mes (registrados y proyectados).</span>
          </Campo>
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

        <div className={`grid gap-3 ${tipo === 'servicio' ? '' : 'sm:grid-cols-2'}`}>
          <Campo titulo={tipo === 'servicio' ? 'Mes y año de la primera cuota' : 'Desde'}>
            <SelectorPeriodo valor={desde} onCambio={setDesde} anios={anios} />
          </Campo>
          {tipo !== 'servicio' && (
            <Campo titulo="Hasta (opcional)">
              <SelectorPeriodo valor={hasta} onCambio={setHasta} anios={anios} opcional />
            </Campo>
          )}
        </div>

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
          <p className="mt-0.5 text-xs text-gris">Nada de esto se guarda ni modifica clientes, obligaciones, servicios, facturación o pagos.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={botonPrimario} style={{ background: COLOR_SIMULADO }} onClick={() => setEditando('nuevo')}>
            + Agregar simulación
          </button>
          <button type="button" className={boton} onClick={() => setEscenarios([])} disabled={!escenarios.length}>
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
