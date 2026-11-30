import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { tarjeta, Aviso } from '../../components/ui'
import { useDatos, useEjecutar } from '../../datos/useDatos'
import { formatoCLP, formatoFecha } from '../../lib/formato'
import { MESES, hoyChile, lineasDeEmpresa, periodoChile } from '../obligaciones/calculos'
import { CalendarioTareas } from './CalendarioTareas'
import { agendaPorTipo, fechaLarga, saludo, totalPorFacturar, resumenInicio, type Vencimiento } from './calculos'

const VISIBLES = 6

const TIPOS: Record<string, { titulo: string; fondo: string; punto: string; vacio: string }> = {
  IMPUESTOS: { titulo: 'Impuestos', fondo: 'bg-[#EEF1F7]', punto: 'bg-azul', vacio: 'Sin impuestos pendientes.' },
  COTIZACIONES: { titulo: 'Cotizaciones', fondo: 'bg-[#EEF1F7]', punto: 'bg-[#6F8BC2]', vacio: 'Sin cotizaciones pendientes.' },
  POSTERGACION: { titulo: 'Postergaciones', fondo: 'bg-[#FBF1EC]', punto: 'bg-[#D9A38C]', vacio: 'Sin postergaciones pendientes.' },
  CONVENIO: { titulo: 'Convenios', fondo: 'bg-gris-claro', punto: 'bg-gris', vacio: 'Sin cuotas de convenio pendientes.' },
}

function textoDias(v: Vencimiento) {
  if (v.dias < 0) return `${-v.dias} día${v.dias === -1 ? '' : 's'} de atraso`
  if (v.dias === 0) return 'Vence hoy'
  return v.dias === 1 ? 'Falta 1 día' : `Faltan ${v.dias} días`
}

const estiloDias = (v: Vencimiento) =>
  v.dias < 0 ? 'bg-[#FBEDE8] font-medium text-[#9a4f2e]' : v.dias === 0 ? 'bg-[#FDF6DC] font-medium text-amber-800' : 'text-tinta/60'

function GrupoAgenda({ concepto, lista, total, atrasados }: { concepto: string; lista: Vencimiento[]; total: number; atrasados: number }) {
  const [todos, setTodos] = useState(false)
  const g = TIPOS[concepto]
  const visibles = todos ? lista : lista.slice(0, VISIBLES)
  return (
    <section className={`rounded-xl ${g.fondo} p-3`} aria-label={g.titulo}>
      <h3 className="flex flex-wrap items-center gap-2 px-1 text-xs font-semibold uppercase tracking-wider text-tinta/80">
        <i className={`size-2 rounded-full ${g.punto}`} aria-hidden="true" />
        {g.titulo}
        <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold normal-case tracking-normal text-tinta/70">{lista.length}</span>
        {atrasados > 0 && (
          <span className="rounded-full bg-[#FBEDE8] px-2 py-0.5 text-[11px] font-semibold normal-case tracking-normal text-[#9a4f2e]">
            {atrasados} atrasado{atrasados === 1 ? '' : 's'}
          </span>
        )}
        {lista.length > 0 && <b className="ml-auto text-sm normal-case tracking-normal tabular-nums text-tinta">{formatoCLP(total)}</b>}
      </h3>
      {lista.length === 0 ? (
        <p className="px-1 pt-2 text-sm text-tinta/50">{g.vacio}</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {visibles.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-white/85 px-3 py-2 text-sm">
              <span className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                <b className="block truncate font-medium">{v.empresa.razon_social}</b>
                <span className="text-xs text-gris">Vence el {formatoFecha(v.fecha)}</span>
              </span>
              <span className={`rounded-full px-2 py-0.5 text-xs ${estiloDias(v)}`}>{textoDias(v)}</span>
              <span className="flex-1 sm:hidden" />
              <b className="w-24 text-right tabular-nums">{formatoCLP(v.monto)}</b>
            </li>
          ))}
        </ul>
      )}
      {lista.length > VISIBLES && (
        <button type="button" onClick={() => setTodos(!todos)} className="mt-2 px-1 text-xs text-azul underline">
          {todos ? 'Mostrar menos' : `Ver los ${lista.length - VISIBLES} restantes`}
        </button>
      )}
    </section>
  )
}

function Tarjeta(p: { titulo: string; enlace: string; texto: string; ayuda: string; children: ReactNode }) {
  return (
    <section className={`${tarjeta} p-5`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-azul">{p.titulo}</h2>
          <p className="mt-0.5 text-xs text-gris">{p.ayuda}</p>
        </div>
        <Link to={p.enlace} className="whitespace-nowrap rounded-full px-3 py-1 text-xs text-azul ring-1 ring-azul/20 hover:bg-azul/5">
          {p.texto} →
        </Link>
      </div>
      <div className="mt-4">{p.children}</div>
    </section>
  )
}

/**
 * Inicio: agenda de trabajo. Impuestos y cotizaciones por vencer, servicios por
 * facturar y un calendario de tareas personales; lo demás sigue en sus módulos.
 */
export function InicioPage() {
  const { datos, cargando } = useDatos()
  const { ejecutar, aviso, setAviso } = useEjecutar()
  const [ahora] = useState(() => new Date())
  const actual = useMemo(() => periodoChile(ahora), [ahora])
  const lineas = useMemo(() => new Map(datos.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, datos)])), [datos])
  const r = useMemo(() => resumenInicio(datos, lineas, actual), [datos, lineas, actual])
  const agenda = useMemo(() => agendaPorTipo(r.vencimientos), [r.vencimientos])
  const porFacturar = useMemo(() => totalPorFacturar(r.porFacturar), [r.porFacturar])
  const tipoServicio = useMemo(() => new Map(datos.servicios.map((s) => [s.id, s.tipo])), [datos.servicios])

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-semibold tracking-tight text-azul">Inicio</h1>
      <p className="text-sm text-gris first-letter:uppercase">
        {fechaLarga(ahora)}
        {cargando && ' · cargando…'}
      </p>

      <header className="relative mt-4 overflow-hidden rounded-2xl bg-azul px-6 py-5 text-white shadow-sm">
        <svg viewBox="0 0 120 80" className="pointer-events-none absolute -right-2 -top-3 h-28 opacity-15" aria-hidden="true">
          <rect x="0" y="6" width="44" height="9" fill="#fff" />
          <rect x="0" y="20" width="44" height="9" fill="#fff" />
          <rect x="15" y="34" width="14" height="44" fill="#fff" />
          <path d="M80 6h22L72 42l30 36H80L50 42z" fill="#F2D9D0" />
        </svg>
        <p className="text-2xl font-semibold tracking-tight">{saludo(ahora)}</p>
        <p className="mt-0.5 text-sm text-rosado">Estas son tus tareas pendientes</p>
      </header>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)]">
        <Tarjeta
          titulo="Agenda de vencimientos"
          enlace="/obligaciones"
          texto="Obligación mensual"
          ayuda="Pendientes de pago de los clientes, por tipo: atrasados y los próximos 30 días."
        >
          <div className="space-y-3">
            {agenda.map((g) => (
              <GrupoAgenda key={g.concepto} {...g} />
            ))}
          </div>
        </Tarjeta>

        <div className="grid min-w-0 gap-4">
        <Tarjeta titulo="Servicios pendientes de facturar" enlace="/facturacion" texto="Facturación" ayuda="Facturación mensual → Otros servicios, todavía sin factura.">
          <div className="rounded-xl bg-rosado px-4 py-3 text-azul-oscuro">
            <p className="text-xs">Total pendiente de facturar</p>
            <p className="text-2xl font-semibold tabular-nums">{formatoCLP(porFacturar.total)}</p>
            <p className="text-xs text-azul-oscuro/70">
              {r.porFacturar.length} servicio{r.porFacturar.length === 1 ? '' : 's'}
              {porFacturar.sinMonto > 0 && ` · ${porFacturar.sinMonto} sin monto (no suman)`}
            </p>
          </div>
          <ul className="mt-3 divide-y divide-black/5 text-sm">
            {r.porFacturar.map((f) => (
              <li key={f.id} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <b className="block truncate font-medium">{f.nombre || 'Sin empresa'}</b>
                  <span className="text-xs text-gris">
                    {(f.servicio_id && tipoServicio.get(f.servicio_id)) || f.glosa || 'Sin glosa'} · {MESES[f.mes - 1]} {f.anio}
                  </span>
                </span>
                <b className={`whitespace-nowrap tabular-nums ${f.monto ? '' : 'text-xs font-normal text-gris'}`}>{f.monto ? formatoCLP(f.monto) : 'Sin monto'}</b>
              </li>
            ))}
            {r.porFacturar.length === 0 && <li className="py-3 text-gris">✓ No hay servicios pendientes de facturar.</li>}
          </ul>
        </Tarjeta>

        <section className={`${tarjeta} p-5`} aria-label="Mis tareas">
          <h2 className="text-base font-semibold text-azul">Mis tareas</h2>
          <p className="mt-0.5 text-xs text-gris">Agenda personal. No afecta obligaciones ni registros de clientes.</p>
          <div className="mt-3">
            <CalendarioTareas tareas={datos.recordatorios} hoy={hoyChile(ahora)} ejecutar={ejecutar} />
          </div>
        </section>
        </div>
      </div>

      <Aviso texto={aviso} onCerrar={() => setAviso('')} />
    </div>
  )
}
