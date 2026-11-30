import { useMemo, useState, type ReactNode } from 'react'
import { Metrica, boton, campoCorto, tarjeta } from '../../components/ui'
import { useDatos } from '../../datos/useDatos'
import { formatoCLP } from '../../lib/formato'
import { etiquetaConcepto, lineasDeEmpresa, periodoChile } from '../obligaciones/calculos'
import { original, porRecibir, proyeccionAnual, type Escenario, type Medida, type Monto, type Seleccion } from './calculos'
import { Desglose } from './Desglose'
import { COLOR_SIMULADO, GraficoAnual, Muestra } from './GraficoAnual'
import { PanelSimulacion } from './Simulador'
import { almacenSimulacion, useSimulaciones } from './almacenSimulacion'

const thBase = 'px-2 py-2 text-xs font-medium text-gris'
const th = `${thBase} text-right`
const num = 'whitespace-nowrap px-2 py-2 text-right tabular-nums'
const SIN_ESCENARIOS: Escenario[] = []
const miles = (n: number) => (n ? Math.round(n).toLocaleString('es-CL') : '—')

/** Cifra seleccionable: abre el desglose. Sin monto, se muestra como texto. */
function Cifra({ valor, onAbrir, etiqueta, children }: { valor: number; onAbrir: () => void; etiqueta: string; children: ReactNode }) {
  if (!valor) return <>{children}</>
  return (
    <button
      type="button"
      onClick={onAbrir}
      aria-label={`Ver detalle: ${etiqueta}`}
      title="Ver detalle"
      className="-mx-1 rounded px-1 tabular-nums underline-offset-2 transition-colors hover:bg-azul/10 hover:text-azul hover:underline"
    >
      {children}
    </button>
  )
}

/** Celda del mes: muestra el total y marca lo proyectado (*) y lo simulado (+). */
function Celda({ m, actual, onAbrir, etiqueta }: { m: Monto; actual: boolean; onAbrir: () => void; etiqueta: string }) {
  const notas = [m.proyectado ? `Incluye ${formatoCLP(m.proyectado)} proyectado` : '', m.simulado ? `Incluye ${formatoCLP(m.simulado)} simulado` : '']
    .filter(Boolean)
    .join(' · ')
  return (
    <td className={`${num} ${actual ? 'bg-gris-claro' : ''}`} title={notas || undefined}>
      <Cifra valor={m.total || m.simulado} onAbrir={onAbrir} etiqueta={etiqueta}>
        <span style={m.simulado ? { color: COLOR_SIMULADO, fontWeight: 600 } : undefined}>{miles(m.total)}</span>
        {m.proyectado > 0 && <span className="text-[#C9744F]">*</span>}
        {m.simulado !== 0 && <span style={{ color: COLOR_SIMULADO }}>+</span>}
      </Cifra>
    </td>
  )
}

export function ProyeccionesPage() {
  const { datos, cargando } = useDatos()
  const actual = useMemo(() => periodoChile(), [])
  const [anio, setAnio] = useState(actual.anio)
  // Simulación: guardada aparte de los datos oficiales (ver almacenSimulacion).
  // «Salir» solo la oculta; los escenarios se conservan para la próxima vez.
  const [simulando, setSimulando] = useState(false)
  const escenarios = useSimulaciones()
  const setEscenarios = almacenSimulacion.guardar
  const [seleccion, setSeleccion] = useState<Seleccion | null>(null)

  const lineas = useMemo(() => new Map(datos.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, datos)])), [datos])
  const activos = simulando ? escenarios : SIN_ESCENARIOS
  const p = useMemo(() => proyeccionAnual(datos, lineas, anio, actual, activos), [datos, lineas, anio, actual, activos])
  const anios = [...new Set([actual.anio - 1, actual.anio, actual.anio + 1, actual.anio + 2, ...datos.obligaciones.map((o) => o.anio)])].sort()
  const mesActual = anio === actual.anio ? actual.mes : 0
  const haySimulado = simulando && p.meses.some((m) => m.total.simulado !== 0)

  const abrir = (concepto: string | null, mes: number | null, medida: Medida = 'total') => setSeleccion({ concepto, mes, medida })
  const salir = () => setSimulando(false)

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight text-azul">
            Proyección Honorarios
            {simulando && (
              <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white" style={{ background: COLOR_SIMULADO }}>
                Modo simulación
              </span>
            )}
          </h1>
          <p className="text-sm text-gris">Ingresos propios de Somos Tributek por mes: lo recibido y lo que esperamos recibir.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm">
            Año{' '}
            <select aria-label="Año" className={campoCorto} value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
              {anios.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          {!simulando && (
            <button type="button" className={boton} onClick={() => setSimulando(true)} style={{ borderColor: COLOR_SIMULADO, color: COLOR_SIMULADO }}>
              Simular ingresos
            </button>
          )}
        </div>
      </div>

      {simulando && (
        <PanelSimulacion escenarios={escenarios} setEscenarios={setEscenarios} total={p.total} anio={anio} actual={actual} onSalir={salir} />
      )}

      <section className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Metrica titulo={`Total proyectado ${anio}`} valor={formatoCLP(original(p.total))} />
        <Metrica titulo="Recibido" valor={formatoCLP(p.total.recibido)} />
        <Metrica titulo="Por recibir" valor={formatoCLP(porRecibir(p.total))} />
      </section>

      <section className={`${tarjeta} mt-4 p-4`}>
        <h2 className="mb-3 text-sm font-semibold text-azul">
          Ingresos por mes{haySimulado && <span style={{ color: COLOR_SIMULADO }}> · con simulación</span>}
        </h2>
        <GraficoAnual meses={p.meses} mesActual={mesActual} simulacion={simulando} onMes={(mes) => abrir(null, mes)} />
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
            {p.conceptos.map((c) => {
              const nombre = etiquetaConcepto(c.concepto)
              return (
                <tr key={c.concepto}>
                  <td className="whitespace-nowrap px-2 py-2 font-medium">
                    <Cifra valor={1} onAbrir={() => abrir(c.concepto, null)} etiqueta={`${nombre} ${anio}`}>
                      {nombre}
                    </Cifra>
                  </td>
                  {p.meses.map((m) => (
                    <Celda
                      key={m.mes}
                      m={m.porConcepto[c.concepto]}
                      actual={m.mes === mesActual}
                      onAbrir={() => abrir(c.concepto, m.mes)}
                      etiqueta={`${nombre}, ${m.nombre} ${anio}`}
                    />
                  ))}
                  <td className={`${num} font-semibold`}>
                    <Cifra valor={c.total.total || c.total.simulado} onAbrir={() => abrir(c.concepto, null)} etiqueta={`${nombre}, total ${anio}`}>
                      {miles(c.total.total)}
                    </Cifra>
                  </td>
                </tr>
              )
            })}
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
              <td className="px-2 py-2">
                <Cifra valor={p.total.total} onAbrir={() => abrir(null, null)} etiqueta={`todos los ingresos ${anio}`}>
                  Total del mes
                </Cifra>
              </td>
              {p.meses.map((m) => (
                <td key={m.mes} className={num}>
                  <Cifra valor={m.total.total || m.total.simulado} onAbrir={() => abrir(null, m.mes)} etiqueta={`total de ${m.nombre} ${anio}`}>
                    {miles(m.total.total)}
                  </Cifra>
                </td>
              ))}
              <td className={num}>
                <Cifra valor={p.total.total || p.total.simulado} onAbrir={() => abrir(null, null)} etiqueta={`total ${anio}`}>
                  {miles(p.total.total)}
                </Cifra>
              </td>
            </tr>
            <tr className="text-xs">
              <td className="px-2 py-1.5">
                <span className="flex items-center gap-1.5">
                  <Muestra tipo="recibido" /> Recibido
                </span>
              </td>
              {p.meses.map((m) => (
                <td key={m.mes} className={`${num} py-1.5`}>
                  <Cifra valor={m.total.recibido} onAbrir={() => abrir(null, m.mes, 'recibido')} etiqueta={`recibido en ${m.nombre} ${anio}`}>
                    {miles(m.total.recibido)}
                  </Cifra>
                </td>
              ))}
              <td className={`${num} py-1.5`}>
                <Cifra valor={p.total.recibido} onAbrir={() => abrir(null, null, 'recibido')} etiqueta={`recibido ${anio}`}>
                  {miles(p.total.recibido)}
                </Cifra>
              </td>
            </tr>
            <tr className="text-xs">
              <td className="px-2 py-1.5">
                <span className="flex items-center gap-1.5">
                  <Muestra tipo="pendiente" /> Por recibir
                </span>
              </td>
              {p.meses.map((m) => (
                <td key={m.mes} className={`${num} py-1.5`}>
                  <Cifra valor={porRecibir(m.total)} onAbrir={() => abrir(null, m.mes, 'porRecibir')} etiqueta={`por recibir en ${m.nombre} ${anio}`}>
                    {miles(porRecibir(m.total))}
                  </Cifra>
                </td>
              ))}
              <td className={`${num} py-1.5`}>
                <Cifra valor={porRecibir(p.total)} onAbrir={() => abrir(null, null, 'porRecibir')} etiqueta={`por recibir ${anio}`}>
                  {miles(porRecibir(p.total))}
                </Cifra>
              </td>
            </tr>
            {simulando && (
              <tr className="text-xs font-medium" style={{ color: COLOR_SIMULADO }}>
                <td className="px-2 py-1.5">
                  <span className="flex items-center gap-1.5">
                    <Muestra tipo="simulado" /> Simulado
                  </span>
                </td>
                {p.meses.map((m) => (
                  <td key={m.mes} className={`${num} py-1.5`}>
                    {m.total.simulado > 0 ? '+' : ''}
                    {miles(m.total.simulado)}
                  </td>
                ))}
                <td className={`${num} py-1.5`}>
                  {p.total.simulado > 0 ? '+' : ''}
                  {miles(p.total.simulado)}
                </td>
              </tr>
            )}
          </tfoot>
        </table>
      </div>
      <p className="mt-2 text-xs text-gris">
        Considera honorarios, cuotas de formalización, modificación, término de giro, regularización y declaración de
        renta, y cobranza. Las cuotas de servicios cuentan en su mes. <span className="text-[#C9744F]">*</span> Incluye
        honorarios proyectados con la tarifa de la empresa, para meses que aún no tienen honorarios registrados.
        {simulando && (
          <>
            {' '}
            <span style={{ color: COLOR_SIMULADO }}>+</span> Incluye montos simulados (en verde); la fila «Total del mes» los suma.
          </>
        )}{' '}
        Haz clic en un concepto o monto para ver qué clientes lo componen.
      </p>

      {seleccion && <Desglose meses={p.meses} anio={anio} seleccion={seleccion} onCerrar={() => setSeleccion(null)} />}
    </div>
  )
}
