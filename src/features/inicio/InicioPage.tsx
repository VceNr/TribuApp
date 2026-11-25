import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { tarjeta } from '../../components/ui'
import { useDatos } from '../../datos/useDatos'
import { formatoCLP, formatoFecha } from '../../lib/formato'
import { MESES, etiquetaConcepto, lineasDeEmpresa, periodoChile } from '../obligaciones/calculos'
import { resumenInicio, type Urgencia } from './calculos'
import { cuando } from './Recordatorios'

const COLOR_URGENCIA: Record<Urgencia, string> = {
  vencido: 'bg-red-100 text-red-800',
  hoy: 'bg-amber-100 text-amber-800',
  pronto: 'bg-rosado text-azul-oscuro',
  vigente: 'bg-gris-claro text-tinta/70',
}

const VISIBLES = 10

function Seccion(p: { titulo: string; cuenta: number; enlace: string; texto: string; ayuda: string; children: ReactNode }) {
  return (
    <section className={`${tarjeta} p-5`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-azul">
            {p.titulo} <span className="ml-1 rounded-full bg-gris-claro px-2 py-0.5 text-xs font-medium text-tinta/70">{p.cuenta}</span>
          </h2>
          <p className="mt-0.5 text-xs text-gris">{p.ayuda}</p>
        </div>
        <Link to={p.enlace} className="whitespace-nowrap text-xs text-azul underline">
          {p.texto}
        </Link>
      </div>
      <div className="mt-3">{p.children}</div>
    </section>
  )
}

/**
 * Inicio: solo lo prioritario. Recordatorios, obligaciones sin enviar y el
 * checklist de balances siguen en sus módulos; aquí ya no se muestran.
 */
export function InicioPage() {
  const { datos, cargando } = useDatos()
  const actual = useMemo(() => periodoChile(), [])
  const lineas = useMemo(() => new Map(datos.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, datos)])), [datos])
  const r = useMemo(() => resumenInicio(datos, lineas, actual), [datos, lineas, actual])

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-semibold tracking-tight text-azul">Inicio</h1>
      <p className="text-sm text-gris">
        {MESES[actual.mes - 1]} {actual.anio}
        {cargando && ' · cargando…'}
      </p>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Seccion
          titulo="Control de vencimientos"
          cuenta={r.vencimientos.length}
          enlace="/obligaciones"
          texto="Ver Obligación mensual"
          ayuda={
            r.atrasados.length
              ? `${r.atrasados.length} vencido${r.atrasados.length === 1 ? '' : 's'} y los que vencen dentro de 30 días.`
              : 'Los que vencen dentro de 30 días.'
          }
        >
          <ul className="divide-y divide-black/5 text-sm">
            {r.vencimientos.slice(0, VISIBLES).map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-2 py-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${COLOR_URGENCIA[v.estado]}`}>{cuando(v.dias)}</span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate">{v.empresa.razon_social}</b>
                  <span className="text-xs text-gris">
                    {etiquetaConcepto(v.concepto)} · vence {formatoFecha(v.fecha)}
                  </span>
                </span>
                <b className="tabular-nums">{formatoCLP(v.monto)}</b>
              </li>
            ))}
            {r.vencimientos.length === 0 && <li className="py-3 text-gris">✓ No hay vencimientos pendientes.</li>}
          </ul>
          {r.vencimientos.length > VISIBLES && <p className="mt-2 text-xs text-gris">y {r.vencimientos.length - VISIBLES} más.</p>}
        </Seccion>

        <Seccion
          titulo="Servicios pendientes de facturar"
          cuenta={r.porFacturar.length}
          enlace="/facturacion"
          texto="Ir a Facturación"
          ayuda="Facturación mensual → Otros servicios, todavía sin factura."
        >
          <ul className="divide-y divide-black/5 text-sm">
            {r.porFacturar.slice(0, VISIBLES).map((f) => (
              <li key={f.id} className="flex flex-wrap items-center gap-2 py-2">
                <span className="min-w-0 flex-1">
                  <b className="block truncate">{f.nombre || 'Sin empresa'}</b>
                  <span className="text-xs text-gris">
                    {f.glosa || 'Sin glosa'} · {MESES[f.mes - 1]} {f.anio}
                  </span>
                </span>
                <b className="tabular-nums">{f.monto ? formatoCLP(f.monto) : 'Sin monto'}</b>
              </li>
            ))}
            {r.porFacturar.length === 0 && <li className="py-3 text-gris">✓ No hay servicios pendientes de facturar.</li>}
          </ul>
          {r.porFacturar.length > VISIBLES && <p className="mt-2 text-xs text-gris">y {r.porFacturar.length - VISIBLES} más.</p>}
        </Seccion>
      </div>
    </div>
  )
}
