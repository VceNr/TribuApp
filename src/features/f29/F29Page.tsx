import { useAviso } from '../../lib/avisos'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Metrica, boton, botonPrimario, campo, campoCorto, tarjeta, Aviso } from '../../components/ui'
import { useDatos } from '../../datos/useDatos'
import { formatoRut, limpiarRut } from '../../lib/formato'
import { MESES } from '../obligaciones/calculos'
import { almacenF29, useF29 } from './almacen'
import { calcular, dinero } from './calculos'
import { cargarRcv, proyeccionInicial } from './cargar'
import { asegurarPermiso, buscarRcv, carpetaDisponible, carpetaRecordada, elegirCarpeta } from './carpeta'
import { ProyeccionEmpresa } from './ProyeccionEmpresa'

/** Contenedor con scroll de la app (el <main> del diseño). */
const contenedorScroll = () => document.querySelector('main')

/** Tiempo que la última empresa revisada queda resaltada al volver al panel. */
const RESALTE_MS = 6000

const th = 'px-3 py-2 text-left text-xs font-medium text-gris'
const td = 'px-3 py-2.5'

export function F29Page() {
  const { datos, cargando } = useDatos()
  const { periodo, proyecciones } = useF29()
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [aviso, setAviso] = useAviso()
  const [carpeta, setCarpeta] = useState<string | null>(null)
  const [estado, setEstado] = useState('')
  const [procesando, setProcesando] = useState(false)
  // Al volver al panel: posición del listado y última empresa revisada.
  const scrollPanel = useRef<number | null>(null)
  const [ultimaId, setUltimaId] = useState<string | null>(null)

  useLayoutEffect(() => {
    if (empresaId || scrollPanel.current === null) return
    const main = contenedorScroll()
    if (main) main.scrollTop = scrollPanel.current
    scrollPanel.current = null
  }, [empresaId])

  useEffect(() => {
    if (!ultimaId) return
    const t = setTimeout(() => setUltimaId(null), RESALTE_MS)
    return () => clearTimeout(t)
  }, [ultimaId])

  useEffect(() => {
    if (carpetaDisponible()) carpetaRecordada().then(setCarpeta)
  }, [])

  // Solo empresas afectas o mixtas: las exentas no declaran IVA en el F29. Se lee
  // de la clasificación de la ficha; las exentas siguen en el sistema, solo no aparecen aquí.
  const activas = datos.empresas
    .filter((e) => e.activa && e.iva !== 'exenta')
    .sort((a, b) => a.razon_social.localeCompare(b.razon_social, 'es'))
  const exentas = datos.empresas.filter((e) => e.activa && e.iva === 'exenta').length
  const empresa = activas.find((e) => e.id === empresaId)
  const q = busqueda.trim().toLowerCase()
  const visibles = activas.filter((e) => !q || `${e.razon_social} ${e.rut} ${limpiarRut(e.rut)}`.toLowerCase().includes(q))
  const mes = MESES[periodo.mes - 1]
  const anios = [periodo.anio - 1, periodo.anio, periodo.anio + 1]

  const resultadoDe = (id: string) => {
    const p = proyecciones[id]
    if (!p?.procesada) return null
    const r = calcular(p)
    return { r, texto: r.esRemanente ? `Remanente ${dinero(Math.abs(r.impuesto))}` : r.total > 0 ? `Pagar ${dinero(r.total)}` : 'Sin pago' }
  }
  const listas = activas.filter((e) => resultadoDe(e.id))

  function cambiarPeriodo(nuevo: typeof periodo) {
    if (
      Object.keys(proyecciones).length &&
      !confirm(`¿Iniciar ${MESES[nuevo.mes - 1]} ${nuevo.anio}?\n\nSe limpiarán las proyecciones en curso. Las empresas y la carpeta RCV se mantienen.`)
    )
      return
    almacenF29.iniciarPeriodo(nuevo)
    setEstado(`Período iniciado: ${MESES[nuevo.mes - 1]} ${nuevo.anio}.`)
  }

  async function procesarTodas() {
    if (!confirm('ANTES DE PROCESAR TODAS\n\n¿Realizaste el acuse de recibo correspondiente para las empresas que vas a procesar?\n\nAceptar = SÍ\nCancelar = NO'))
      return setAviso('Proceso detenido: primero realiza los acuses de recibo.')
    if (!(await asegurarPermiso())) return setAviso('Primero configura y autoriza la carpeta RCV.')
    setProcesando(true)
    let listos = 0
    let sinRcv = 0
    let errores = 0
    try {
      for (const [i, e] of activas.entries()) {
        setEstado(`Procesando ${i + 1} de ${activas.length}: ${e.razon_social}`)
        try {
          const { archivos, avisos } = await buscarRcv(e.rut, periodo)
          if (!archivos.length) {
            sinRcv++
            continue
          }
          const base = almacenF29.leer().proyecciones[e.id] ?? proyeccionInicial(datos, e, periodo)
          const { proyeccion } = await cargarRcv(base, archivos)
          proyeccion.avisos = [...avisos, ...proyeccion.avisos]
          almacenF29.guardar(e.id, proyeccion)
          listos++
        } catch (error) {
          if (i === 0 && error instanceof Error && error.message.includes('carpeta')) throw error
          errores++
        }
      }
      setEstado(`Proceso terminado: ${listos} listas · ${sinRcv} sin RCV · ${errores} con error.`)
    } catch (error) {
      setEstado('')
      setAviso(`❌ ${error instanceof Error ? error.message : 'No se pudo procesar.'}`)
    } finally {
      setProcesando(false)
    }
  }

  const toast = <Aviso texto={aviso} onCerrar={() => setAviso('')} />

  if (empresa)
    return (
      <>
        <ProyeccionEmpresa
          key={empresa.id}
          empresa={empresa}
          datos={datos}
          periodo={periodo}
          proyeccion={proyecciones[empresa.id]}
          avisar={setAviso}
          onVolver={() => {
            setUltimaId(empresa.id)
            setEmpresaId(null)
          }}
        />
        {toast}
      </>
    )

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-azul">Proyección F29</h1>
          <p className="text-sm text-gris">Selecciona una empresa y trabaja su proyección mensual. Sin historial.</p>
          {exentas > 0 && (
            <p className="text-xs text-gris">
              Se muestran las empresas con IVA afecto o mixto. {exentas} empresa{exentas === 1 ? '' : 's'} exenta{exentas === 1 ? '' : 's'} no
              aparece{exentas === 1 ? '' : 'n'}.
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 text-sm">
          Período
          <select aria-label="Mes de la proyección" className={campoCorto} value={periodo.mes} onChange={(e) => cambiarPeriodo({ ...periodo, mes: Number(e.target.value) })}>
            {MESES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select aria-label="Año de la proyección" className={campoCorto} value={periodo.anio} onChange={(e) => cambiarPeriodo({ ...periodo, anio: Number(e.target.value) })}>
            {anios.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>
      </div>

      <section className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metrica titulo="Total empresas" valor={String(activas.length)} />
        <Metrica titulo="Listas" valor={String(listas.length)} />
        <Metrica titulo="Pendientes" valor={String(activas.length - listas.length)} />
        <Metrica titulo="Con impuesto" valor={String(listas.filter((e) => (resultadoDe(e.id)?.r.total ?? 0) > 0).length)} />
      </section>

      <section className={`${tarjeta} mt-4 flex flex-wrap items-center gap-3 p-4`}>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-azul">Carpeta RCV</p>
          <p className="text-xs text-gris">
            {!carpetaDisponible()
              ? 'La búsqueda automática requiere Chrome o Edge de escritorio. Puedes cargar los CSV a mano en cada empresa.'
              : carpeta
                ? `Carpeta autorizada: ${carpeta}`
                : 'Aún no has configurado una carpeta. Se buscan los CSV por RUT y período.'}
          </p>
          {estado && <p className="mt-1 text-xs text-azul">{estado}</p>}
        </div>
        {carpetaDisponible() && (
          <>
            <button
              type="button"
              className={boton}
              onClick={async () => {
                const nombre = await elegirCarpeta()
                if (nombre) {
                  setCarpeta(nombre)
                  setAviso('✅ Carpeta RCV autorizada.')
                }
              }}
            >
              Configurar carpeta RCV
            </button>
            <button type="button" className={botonPrimario} disabled={procesando || !activas.length} onClick={procesarTodas}>
              {procesando ? 'Procesando…' : 'Procesar todas'}
            </button>
          </>
        )}
      </section>

      <input
        aria-label="Buscar empresa"
        placeholder="Buscar empresa o RUT…"
        className={`${campo} mt-4 max-w-xs`}
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
      />

      <div className={`${tarjeta} mt-3 overflow-x-auto`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-black/10">
              <th className={th}>Empresa</th>
              <th className={th}>RUT</th>
              <th className={th}>Estado</th>
              <th className={th}>Período</th>
              <th className={th}>Resultado</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {visibles.map((e) => {
              const res = resultadoDe(e.id)
              return (
                <tr key={e.id} className={`transition-colors duration-1000 ${e.id === ultimaId ? 'bg-[#F2D9D0]' : ''}`} aria-current={e.id === ultimaId ? 'true' : undefined}>
                  <td className={`${td} font-semibold`}>{e.razon_social}</td>
                  <td className={`${td} whitespace-nowrap`}>{e.rut ? formatoRut(e.rut) : 'Sin RUT'}</td>
                  <td className={td}>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${res ? 'bg-emerald-100 text-emerald-800' : proyecciones[e.id] ? 'bg-rosado text-azul-oscuro' : 'bg-gris-claro text-tinta/70'}`}>
                      {res ? 'LISTO' : proyecciones[e.id] ? 'EN EDICIÓN' : 'PENDIENTE'}
                    </span>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>
                    {mes} {periodo.anio}
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{res?.texto ?? '—'}</td>
                  <td className={`${td} text-right`}>
                    <button
                      type="button"
                      className={boton}
                      onClick={async () => {
                        // Dentro del clic el navegador puede pedir el permiso de la carpeta.
                        if (carpetaDisponible() && (await asegurarPermiso())) setCarpeta(await carpetaRecordada())
                        scrollPanel.current = contenedorScroll()?.scrollTop ?? 0
                        setEmpresaId(e.id)
                      }}
                    >
                      Abrir proyección
                    </button>
                  </td>
                </tr>
              )
            })}
            {!cargando && visibles.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-gris">
                  {q ? 'Ninguna empresa coincide con la búsqueda.' : 'Aún no hay empresas. Agrégalas en Obligación mensual.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {toast}
    </div>
  )
}
