import { useMemo, useState } from 'react'
import { Metrica, boton, campo, campoCorto, tarjeta } from '../../components/ui'
import { useDatos, useEjecutar } from '../../datos/useDatos'
import { formatoRut, limpiarRut } from '../../lib/formato'
import { REGIMENES, SITUACIONES_IVA, type Empresa } from '../../types/datos'
import { periodoChile } from '../obligaciones/calculos'
import { CONCEPTOS_BALANCE, balanceVacio, checklistCompleto, respondidas } from './calculos'
import { FichaBalance } from './FichaBalance'

const th = 'px-3 py-2 text-left text-xs font-medium text-gris'
const td = 'px-3 py-3 align-top'

const REVISION = { revisado: 'Revisado', parcial: 'Parcial', sin_revisar: 'Sin revisar' } as const
type Revision = keyof typeof REVISION

/**
 * Checklist anual de cada empresa. La ficha de balance y la utilidad estimada se
 * retiraron de la pantalla; sus datos históricos siguen guardados.
 */
export function BalancesPage() {
  const { datos, cargando } = useDatos()
  const { ejecutar, aviso, setAviso } = useEjecutar()
  const anioActual = useMemo(() => periodoChile().anio, [])
  // Igual que el original: se trabaja el año tributario siguiente al ejercicio en curso.
  const [anio, setAnio] = useState(anioActual + 1)
  const [busqueda, setBusqueda] = useState('')
  const [regimen, setRegimen] = useState('')
  const [iva, setIva] = useState('')
  const [revision, setRevision] = useState('')
  const [concepto, setConcepto] = useState('')
  const [abierta, setAbierta] = useState<Empresa | null>(null)

  const balances = useMemo(
    () => new Map(datos.balances.filter((b) => b.anio_tributario === anio).map((b) => [b.empresa_id, b])),
    [datos.balances, anio],
  )
  const de = (e: Empresa) => balances.get(e.id) ?? balanceVacio(e.id, anio)
  const revisionDe = (e: Empresa): Revision =>
    checklistCompleto(de(e).checklist) ? 'revisado' : respondidas(de(e).checklist) ? 'parcial' : 'sin_revisar'
  const activas = datos.empresas.filter((e) => e.activa)

  const q = busqueda.trim().toLowerCase()
  const visibles = activas
    .filter(
      (e) =>
        (!q || `${e.razon_social} ${e.rut} ${limpiarRut(e.rut)}`.toLowerCase().includes(q)) &&
        (!regimen || e.regimen === regimen) &&
        (!iva || e.iva === iva) &&
        (!revision || revisionDe(e) === revision) &&
        (!concepto || de(e).checklist[concepto] === 'SI'),
    )
    .sort((a, b) => a.razon_social.localeCompare(b.razon_social, 'es'))

  const hayFiltros = busqueda || regimen || iva || revision || concepto
  const cuenta = (r: Revision) => activas.filter((e) => revisionDe(e) === r).length

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-azul">Balances</h1>
          <p className="text-sm text-gris">Checklist anual de cada empresa.</p>
        </div>
        <label className="text-sm">
          Año tributario{' '}
          <select aria-label="Año tributario" className={campoCorto} value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
            {Array.from({ length: 8 }, (_, i) => anioActual - 3 + i).map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <span className="ml-2 text-xs text-gris">Ejercicio comercial {anio - 1}</span>
        </label>
      </div>

      <section className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metrica titulo="Empresas" valor={String(activas.length)} />
        <Metrica titulo="Checklist revisado" valor={`${cuenta('revisado')} / ${activas.length}`} />
        <Metrica titulo="Parcial" valor={String(cuenta('parcial'))} />
        <Metrica titulo="Sin revisar" valor={String(cuenta('sin_revisar'))} />
      </section>

      <div className="mt-4 flex flex-wrap gap-2">
        <input aria-label="Buscar empresa" placeholder="Buscar empresa o RUT…" className={`${campo} max-w-xs`} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <select aria-label="Filtrar por régimen" className={campoCorto} value={regimen} onChange={(e) => setRegimen(e.target.value)}>
          <option value="">Todos los regímenes</option>
          {Object.entries(REGIMENES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select aria-label="Filtrar por IVA" className={campoCorto} value={iva} onChange={(e) => setIva(e.target.value)}>
          <option value="">IVA: todas</option>
          {Object.entries(SITUACIONES_IVA).map(([k, v]) => (
            <option key={k} value={k}>
              IVA: {v.toLowerCase()}
            </option>
          ))}
        </select>
        <select aria-label="Filtrar por revisión del checklist" className={campoCorto} value={revision} onChange={(e) => setRevision(e.target.value)}>
          <option value="">Todo el checklist</option>
          {Object.entries(REVISION).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select aria-label="Filtrar por concepto" className={campoCorto} value={concepto} onChange={(e) => setConcepto(e.target.value)}>
          <option value="">Todos los conceptos</option>
          {CONCEPTOS_BALANCE.map(([k, nombre]) => (
            <option key={k} value={k}>
              {nombre} · Sí
            </option>
          ))}
        </select>
        {hayFiltros && (
          <button
            type="button"
            className={boton}
            onClick={() => {
              setBusqueda('')
              setRegimen('')
              setIva('')
              setRevision('')
              setConcepto('')
            }}
          >
            Limpiar filtros
          </button>
        )}
      </div>

      <div className={`${tarjeta} mt-4 overflow-x-auto`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-black/10">
              <th className={th}>Empresa</th>
              <th className={th}>Clasificación tributaria</th>
              {CONCEPTOS_BALANCE.map(([k, nombre]) => (
                <th key={k} className={th}>
                  {nombre}
                </th>
              ))}
              <th className={th}>Checklist</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {visibles.map((e) => {
              const b = de(e)
              const n = respondidas(b.checklist)
              const completo = checklistCompleto(b.checklist)
              return (
                <tr key={e.id}>
                  <td className={td}>
                    <b>{e.razon_social}</b>
                    <span className="block text-xs text-gris">{e.rut ? formatoRut(e.rut) : 'Sin RUT'}</span>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>
                    {REGIMENES[e.regimen].split(' — ')[0]}
                    <span className="block text-xs text-gris">IVA {SITUACIONES_IVA[e.iva].toLowerCase()}</span>
                  </td>
                  {CONCEPTOS_BALANCE.map(([k]) => (
                    <td key={k} className={`${td} text-xs`}>
                      {b.checklist[k] === 'SI' ? (
                        <span className="rounded-full bg-rosado px-2 py-0.5 font-medium text-azul-oscuro">Sí</span>
                      ) : b.checklist[k] === 'NO' ? (
                        <span className="text-tinta/70">No</span>
                      ) : (
                        <span className="text-gris">Sin revisar</span>
                      )}
                    </td>
                  ))}
                  <td className={td}>
                    <button
                      type="button"
                      className={`${boton} whitespace-nowrap ${completo ? 'border-rosado bg-rosado' : n ? 'border-rosado bg-rosado/40' : ''}`}
                      onClick={() => setAbierta(e)}
                    >
                      {completo ? '✓ Checklist revisado' : n ? `Checklist · ${n}/4` : 'Checklist'}
                    </button>
                  </td>
                </tr>
              )
            })}
            {!cargando && visibles.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-center text-gris">
                  {hayFiltros ? 'Ninguna empresa coincide con los filtros.' : 'Aún no hay empresas. Agrégalas en Obligación mensual.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-gris">
        Las empresas se administran en Obligación mensual y aparecen aquí automáticamente. Checklist: rosado claro con
        respuestas parciales; rosado completo con los cuatro conceptos revisados.
      </p>

      {abierta && (
        <FichaBalance key={`${abierta.id}-${anio}`} empresa={abierta} balance={de(abierta)} ejecutar={ejecutar} onCerrar={() => setAbierta(null)} />
      )}
      {aviso && (
        <button
          type="button"
          onClick={() => setAviso('')}
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-tinta px-4 py-2 text-sm text-white shadow-lg md:bottom-6"
        >
          {aviso}
        </button>
      )}
    </div>
  )
}
