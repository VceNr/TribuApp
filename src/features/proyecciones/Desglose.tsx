import { useMemo, useState } from 'react'
import { Modal, campo } from '../../components/ui'
import { formatoCLP, formatoRut, limpiarRut } from '../../lib/formato'
import { MESES, etiquetaConcepto } from '../obligaciones/calculos'
import { ESTADOS_INGRESO, desglose, porRecibir, valorSegun, type EstadoIngreso, type MesProyectado, type Seleccion } from './calculos'
import { COLOR_SIMULADO } from './GraficoAnual'

const COLOR_ESTADO: Record<EstadoIngreso, string> = {
  recibido: 'bg-emerald-100 text-emerald-800',
  parcial: 'bg-amber-100 text-amber-900',
  pendiente: 'bg-rosado text-azul-oscuro',
  proyectado: 'border border-dashed border-[#C9744F] text-[#9a4f2e]',
  simulado: 'border border-dashed border-[#2F8F7B] text-[#1f6b5a]',
}

const MEDIDA = {
  total: 'Total',
  recibido: 'Total recibido',
  porRecibir: 'Total por recibir',
} as const

/** Título de la ventana según lo seleccionado en la tabla. */
function tituloDesglose(s: Seleccion, anio: number) {
  const concepto = s.concepto ? etiquetaConcepto(s.concepto) : 'Todos los ingresos'
  const periodo = s.mes ? `${MESES[s.mes - 1]} ${anio}` : `Año ${anio}`
  const medida = s.medida === 'recibido' ? ' · Recibido' : s.medida === 'porRecibir' ? ' · Por recibir' : ''
  return { titulo: `${concepto}${medida}`, periodo }
}

const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function Desglose({ meses, anio, seleccion, onCerrar }: { meses: MesProyectado[]; anio: number; seleccion: Seleccion; onCerrar: () => void }) {
  const [busqueda, setBusqueda] = useState('')
  const todos = useMemo(() => desglose(meses, seleccion), [meses, seleccion])
  const filtrados = useMemo(() => {
    const q = sinTildes(busqueda.trim())
    const rut = limpiarRut(busqueda)
    if (!q) return todos
    return todos.filter((r) => sinTildes(r.nombre).includes(q) || (rut.length >= 3 && limpiarRut(r.rut).includes(rut)))
  }, [todos, busqueda])

  const { titulo, periodo } = tituloDesglose(seleccion, anio)
  const total = (lista: typeof todos) => lista.reduce((s, r) => s + valorSegun(r, seleccion.medida), 0)
  const oficiales = filtrados.filter((r) => r.origen !== 'simulado')
  const simulados = filtrados.filter((r) => r.origen === 'simulado')
  const verMes = seleccion.mes === null
  const porRecibirMode = seleccion.medida === 'porRecibir'

  const fila = (r: (typeof todos)[number]) => {
    const simulado = r.origen === 'simulado'
    const saldo = r.origen === 'proyectado' ? r.proyectado : simulado ? 0 : r.pendiente
    return (
      <tr key={r.id} className={simulado ? 'bg-[#2F8F7B]/5' : ''}>
        <td className="px-2 py-2">
          <b className="block font-medium" style={simulado ? { color: COLOR_SIMULADO } : undefined}>
            {r.nombre}
          </b>
          <span className="block text-xs text-gris">
            {r.rut ? formatoRut(r.rut) : simulado ? 'No es un cliente registrado' : 'Sin RUT'}
          </span>
        </td>
        <td className="px-2 py-2">
          {etiquetaConcepto(r.concepto)}
          {r.detalle && <span className="block text-xs text-gris">{r.detalle}</span>}
        </td>
        {verMes && <td className="whitespace-nowrap px-2 py-2">{MESES[r.mes - 1].slice(0, 3)} {r.anio}</td>}
        <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">{formatoCLP(r.total)}</td>
        <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">{simulado || r.origen === 'proyectado' ? '—' : formatoCLP(r.recibido)}</td>
        <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">{simulado ? '—' : formatoCLP(saldo)}</td>
        <td className="px-2 py-2">
          <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${COLOR_ESTADO[r.estado]}`}>
            {ESTADOS_INGRESO[r.estado]}
          </span>
        </td>
      </tr>
    )
  }

  const encabezado = (
    <thead>
      <tr className="border-b border-black/10 text-left text-xs text-gris">
        <th className="px-2 py-2 font-medium">Empresa</th>
        <th className="px-2 py-2 font-medium">Concepto</th>
        {verMes && <th className="px-2 py-2 font-medium">Período</th>}
        <th className="px-2 py-2 text-right font-medium">Monto</th>
        <th className="px-2 py-2 text-right font-medium">Recibido</th>
        <th className="px-2 py-2 text-right font-medium">Saldo</th>
        <th className="px-2 py-2 font-medium">Estado</th>
      </tr>
    </thead>
  )

  // En "Por recibir", lo pendiente de cobro y lo proyectado van en grupos separados.
  const grupos = porRecibirMode
    ? [
        { titulo: 'Pendiente de cobro', lista: oficiales.filter((r) => r.origen === 'oficial') },
        { titulo: 'Proyectado (honorarios aún no registrados)', lista: oficiales.filter((r) => r.origen === 'proyectado') },
      ]
    : [{ titulo: '', lista: oficiales }]

  return (
    <Modal titulo={titulo} subtitulo={periodo} onCerrar={onCerrar} ancho="max-w-4xl">
      <input
        type="search"
        className={campo}
        placeholder="Buscar por empresa o RUT"
        aria-label="Buscar por empresa o RUT"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        autoFocus
      />

      <div className="mt-3 max-h-[60vh] overflow-auto">
        <table className="w-full text-sm">
          {encabezado}
          {grupos.map((g) =>
            g.lista.length ? (
              <tbody key={g.titulo || 'oficial'} className="divide-y divide-black/5">
                {g.titulo && (
                  <tr>
                    <td colSpan={verMes ? 7 : 6} className="bg-gris-claro px-2 py-1.5 text-xs font-semibold text-tinta/80">
                      {g.titulo} · {formatoCLP(g.lista.reduce((s, r) => s + porRecibir(r), 0))}
                    </td>
                  </tr>
                )}
                {g.lista.map(fila)}
              </tbody>
            ) : null,
          )}
          {simulados.length > 0 && (
            <tbody className="divide-y divide-black/5">
              <tr>
                <td colSpan={verMes ? 7 : 6} className="px-2 py-1.5 text-xs font-semibold" style={{ color: COLOR_SIMULADO, background: '#2F8F7B14' }}>
                  Modo simulación · no son clientes ni servicios registrados · {formatoCLP(total(simulados))}
                </td>
              </tr>
              {simulados.map(fila)}
            </tbody>
          )}
          {filtrados.length === 0 && (
            <tbody>
              <tr>
                <td colSpan={verMes ? 7 : 6} className="px-2 py-8 text-center text-gris">
                  {todos.length ? 'Ningún registro coincide con la búsqueda.' : 'Sin registros para esta selección.'}
                </td>
              </tr>
            </tbody>
          )}
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rosado px-4 py-3 text-azul-oscuro">
        <span className="text-sm">
          {MEDIDA[seleccion.medida]}
          {busqueda.trim() && filtrados.length !== todos.length && <span className="text-xs"> · filtrado ({filtrados.length} de {todos.length})</span>}
        </span>
        <b className="text-lg tabular-nums">{formatoCLP(total(filtrados))}</b>
      </div>
    </Modal>
  )
}
