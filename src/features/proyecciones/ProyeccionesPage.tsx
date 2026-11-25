import { useMemo, useState } from 'react'
import { Metrica, campoCorto, tarjeta } from '../../components/ui'
import { useDatos } from '../../datos/useDatos'
import { formatoCLP } from '../../lib/formato'
import { etiquetaConcepto, lineasDeEmpresa, periodoChile } from '../obligaciones/calculos'
import { proyeccionAnual, type Monto } from './calculos'
import { GraficoAnual, Muestra } from './GraficoAnual'

const thBase = 'px-2 py-2 text-xs font-medium text-gris'
const th = `${thBase} text-right`
const num = 'whitespace-nowrap px-2 py-2 text-right tabular-nums'
const miles = (n: number) => (n ? Math.round(n).toLocaleString('es-CL') : '—')

/** Celda del mes: muestra el total y marca si incluye algo proyectado. */
function Celda({ m, actual }: { m: Monto; actual: boolean }) {
  return (
    <td className={`${num} ${actual ? 'bg-gris-claro' : ''}`} title={m.proyectado ? `Incluye ${formatoCLP(m.proyectado)} proyectado` : undefined}>
      {miles(m.total)}
      {m.proyectado > 0 && <span className="text-[#C9744F]">*</span>}
    </td>
  )
}

export function ProyeccionesPage() {
  const { datos, cargando } = useDatos()
  const actual = useMemo(() => periodoChile(), [])
  const [anio, setAnio] = useState(actual.anio)
  const lineas = useMemo(() => new Map(datos.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, datos)])), [datos])
  const p = useMemo(() => proyeccionAnual(datos, lineas, anio, actual), [datos, lineas, anio, actual])
  const anios = [...new Set([actual.anio - 1, actual.anio, actual.anio + 1, actual.anio + 2, ...datos.obligaciones.map((o) => o.anio)])].sort()
  const mesActual = anio === actual.anio ? actual.mes : 0

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-azul">Proyección Honorarios</h1>
          <p className="text-sm text-gris">Ingresos propios de TRIBUTEK por mes: lo recibido y lo que esperamos recibir.</p>
        </div>
        <label className="text-sm">
          Año{' '}
          <select aria-label="Año" className={campoCorto} value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
            {anios.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
      </div>

      <section className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Metrica titulo={`Total proyectado ${anio}`} valor={formatoCLP(p.total.total)} />
        <Metrica titulo="Recibido" valor={formatoCLP(p.total.recibido)} />
        <Metrica titulo="Por recibir" valor={formatoCLP(p.total.pendiente + p.total.proyectado)} />
      </section>

      <section className={`${tarjeta} mt-4 p-4`}>
        <h2 className="mb-3 text-sm font-semibold text-azul">Ingresos por mes</h2>
        <GraficoAnual meses={p.meses} mesActual={mesActual} />
      </section>

      <div className={`${tarjeta} mt-4 overflow-x-auto`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-black/10">
              <th className={`${thBase} text-left`}>Concepto</th>
              {p.meses.map((m) => (
                <th key={m.mes} className={`${th} ${m.mes === mesActual ? 'bg-gris-claro text-azul' : ''}`}>
                  {m.nombre.slice(0, 3)}
                </th>
              ))}
              <th className={th}>Total {anio}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {p.conceptos.map((c) => (
              <tr key={c.concepto}>
                <td className="whitespace-nowrap px-2 py-2 font-medium">{etiquetaConcepto(c.concepto)}</td>
                {p.meses.map((m) => (
                  <Celda key={m.mes} m={m.porConcepto[c.concepto]} actual={m.mes === mesActual} />
                ))}
                <td className={`${num} font-semibold`}>{miles(c.total.total)}</td>
              </tr>
            ))}
            {!cargando && p.conceptos.length === 0 && (
              <tr>
                <td colSpan={14} className="px-3 py-8 text-center text-gris">
                  Sin ingresos registrados ni proyectados en {anio}.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="bg-rosado font-semibold text-azul-oscuro">
              <td className="px-2 py-2">Total del mes</td>
              {p.meses.map((m) => (
                <td key={m.mes} className={num}>
                  {miles(m.total.total)}
                </td>
              ))}
              <td className={num}>{miles(p.total.total)}</td>
            </tr>
            <tr className="text-xs">
              <td className="px-2 py-1.5">
                <span className="flex items-center gap-1.5">
                  <Muestra tipo="recibido" /> Recibido
                </span>
              </td>
              {p.meses.map((m) => (
                <td key={m.mes} className={`${num} py-1.5`}>
                  {miles(m.total.recibido)}
                </td>
              ))}
              <td className={`${num} py-1.5`}>{miles(p.total.recibido)}</td>
            </tr>
            <tr className="text-xs">
              <td className="px-2 py-1.5">
                <span className="flex items-center gap-1.5">
                  <Muestra tipo="pendiente" /> Por recibir
                </span>
              </td>
              {p.meses.map((m) => (
                <td key={m.mes} className={`${num} py-1.5`}>
                  {miles(m.total.pendiente + m.total.proyectado)}
                </td>
              ))}
              <td className={`${num} py-1.5`}>{miles(p.total.pendiente + p.total.proyectado)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="mt-2 text-xs text-gris">
        Considera honorarios, cuotas de formalización, modificación, término de giro, regularización y declaración de
        renta, y cobranza. Las cuotas de servicios cuentan en su mes. <span className="text-[#C9744F]">*</span> Incluye
        honorarios proyectados con la tarifa de la empresa, para meses que aún no tienen honorarios registrados.
      </p>
    </div>
  )
}
