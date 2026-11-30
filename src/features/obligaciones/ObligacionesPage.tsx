import { useMemo, useState } from 'react'
import { useAuth } from '../../app/AuthProvider'
import { InsigniaEstado, Metrica, boton, botonPrimario, campo, campoCorto, tarjeta, Aviso } from '../../components/ui'
import { restablecerDatosDePrueba, useDatos, useEjecutar } from '../../datos/useDatos'
import { formatoCLP, formatoRut, limpiarRut } from '../../lib/formato'
import { ESTADOS_OBLIGACION, REGIMENES, SITUACIONES_IVA, type Empresa } from '../../types/datos'
import { guardarEmpresa } from './acciones'
import {
  CONCEPTOS,
  MAQUINAS,
  MESES,
  estadoEfectivo,
  etiquetaConcepto,
  honorariosAntesDelInicio,
  inicioServicios,
  lineasDeDeuda,
  lineasDeEmpresa,
  periodoChile,
  resumenDelMes,
  sumarPorConcepto,
} from './calculos'
import { EmpresaForm } from './EmpresaForm'
import { FichaEmpresa } from './FichaEmpresa'
import { FichaServicio } from './FichaServicio'
import { PestanaF29, PestanaPagos, PestanaPostergaciones, PestanaServicios } from './Pestanas'
import { ReporteAnual } from './ReporteAnual'

const PESTANAS = {
  mes: 'Obligación mensual',
  deuda: 'Deuda acumulada',
  f29: 'F29 enviado',
  pagos: 'Pagos',
  postergaciones: 'Postergaciones',
  servicios: 'Servicios',
} as const
type Pestana = keyof typeof PESTANAS

const th = 'px-3 py-2 text-left text-xs font-medium text-gris'
const td = 'px-3 py-3 align-top'

export function ObligacionesPage() {
  const { modoLocal } = useAuth()
  const { datos, cargando, error, version } = useDatos()
  const { ejecutar, aviso, setAviso } = useEjecutar()
  const actual = useMemo(() => periodoChile(), [])

  const [pestana, setPestana] = useState<Pestana>('mes')
  const [periodo, setPeriodo] = useState(actual)
  const [busqueda, setBusqueda] = useState('')
  const [regimen, setRegimen] = useState('')
  const [iva, setIva] = useState('')
  const [estado, setEstado] = useState('')
  const [concepto, setConcepto] = useState('')
  const [maquina, setMaquina] = useState('')
  const [archivadas, setArchivadas] = useState(false)
  const [fichaId, setFichaId] = useState<string | null>(null)
  const [reporteId, setReporteId] = useState<string | null>(null)
  const [formulario, setFormulario] = useState<Empresa | 'nueva' | null>(null)
  const [servicioAbierto, setServicioAbierto] = useState<{ empresaId: string; servicioId: string | null; tipo: string } | null>(null)

  const lineasPorEmpresa = useMemo(
    () => new Map(datos.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, datos)])),
    [datos],
  )

  const filas = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return datos.empresas
      .map((empresa) => {
        const lineas = lineasPorEmpresa.get(empresa.id) ?? []
        const mes = resumenDelMes(lineas, periodo)
        const ob = datos.obligaciones.find(
          (o) => o.empresa_id === empresa.id && o.anio === periodo.anio && o.mes === periodo.mes,
        )
        const deuda = lineasDeDeuda(lineas, actual).filter((l) => !concepto || l.cargo.concepto === concepto)
        const pendientesMes = mes.lineas.filter((l) => l.saldo > 0 && (!concepto || l.cargo.concepto === concepto))
        return {
          empresa,
          mes,
          estado: estadoEfectivo(ob, mes),
          deuda,
          totalDeuda: deuda.reduce((s, l) => s + l.saldo, 0),
          pendientesMes,
        }
      })
      .filter(
        (f) =>
          f.empresa.activa !== archivadas &&
          (!q || `${f.empresa.razon_social} ${f.empresa.rut} ${limpiarRut(f.empresa.rut)}`.toLowerCase().includes(q)) &&
          (!regimen || f.empresa.regimen === regimen) &&
          (!iva || f.empresa.iva === iva) &&
          (!estado || f.estado === estado) &&
          (!maquina || (f.empresa.maquina_pago || 'No utiliza máquina') === maquina) &&
          (!concepto || (pestana === 'deuda' ? f.deuda.length > 0 : f.pendientesMes.length > 0)),
      )
      .sort((a, b) => a.empresa.razon_social.localeCompare(b.empresa.razon_social, 'es'))
  }, [datos, lineasPorEmpresa, periodo, actual, busqueda, regimen, iva, estado, concepto, maquina, archivadas, pestana])

  const empresaDe = (id: string | null) => datos.empresas.find((e) => e.id === id)
  const ficha = empresaDe(fichaId)
  const reporte = empresaDe(reporteId)
  const anios = [...new Set([actual.anio - 1, actual.anio, actual.anio + 1, ...datos.obligaciones.map((o) => o.anio)])].sort()
  const hayFiltros = busqueda || regimen || iva || estado || concepto || maquina
  const selector = campoCorto
  const esListado = pestana === 'mes' || pestana === 'deuda'

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-azul">Obligación mensual</h1>
          <p className="text-sm text-gris">Registro central de empresas, cobros y pagos.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Mes de trabajo" className={selector} value={periodo.mes} onChange={(e) => setPeriodo({ ...periodo, mes: Number(e.target.value) })}>
            {MESES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select aria-label="Año de trabajo" className={selector} value={periodo.anio} onChange={(e) => setPeriodo({ ...periodo, anio: Number(e.target.value) })}>
            {anios.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <button type="button" className={botonPrimario} onClick={() => setFormulario('nueva')}>
            + Agregar empresa
          </button>
        </div>
      </div>

      <div className="mt-4 flex gap-1 overflow-x-auto border-b border-black/10" role="tablist">
        {Object.entries(PESTANAS).map(([k, v]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={pestana === k}
            onClick={() => setPestana(k as Pestana)}
            className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm ${
              pestana === k ? 'border-azul font-semibold text-azul' : 'border-transparent text-gris hover:text-tinta'
            }`}
          >
            {v}
          </button>
        ))}
      </div>

      {error && <p className="mt-4 text-sm text-red-700">No se pudieron cargar los datos: {error.message}</p>}
      {cargando && <p className="mt-4 text-sm text-gris">Cargando…</p>}

      <div className="mt-4">
        {pestana === 'pagos' && <PestanaPagos datos={datos} ejecutar={ejecutar} avisar={setAviso} onAbrir={(e) => setFichaId(e.id)} />}
        {pestana === 'postergaciones' && (
          <PestanaPostergaciones datos={datos} ejecutar={ejecutar} avisar={setAviso} onAbrir={(e) => setFichaId(e.id)} lineasPorEmpresa={lineasPorEmpresa} />
        )}
        {pestana === 'f29' && (
          <PestanaF29 datos={datos} ejecutar={ejecutar} avisar={setAviso} onAbrir={(e) => setFichaId(e.id)} periodo={periodo} version={version} />
        )}
        {pestana === 'servicios' && (
          <PestanaServicios
            datos={datos}
            ejecutar={ejecutar}
            avisar={setAviso}
            onAbrir={(e) => setFichaId(e.id)}
            onAbrirServicio={(id) => {
              const s = datos.servicios.find((x) => x.id === id)
              if (s) setServicioAbierto({ empresaId: s.empresa_id, servicioId: s.id, tipo: s.tipo })
            }}
          />
        )}

        {esListado && (
          <>
            <div className="flex flex-wrap gap-2">
              <input aria-label="Buscar empresa" placeholder="Buscar empresa o RUT…" className={`${campo} max-w-xs`} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
              <select aria-label="Filtrar por régimen" className={selector} value={regimen} onChange={(e) => setRegimen(e.target.value)}>
                <option value="">Todos los regímenes</option>
                {Object.entries(REGIMENES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <select aria-label="Filtrar por IVA" className={selector} value={iva} onChange={(e) => setIva(e.target.value)}>
                <option value="">IVA: todas</option>
                {Object.entries(SITUACIONES_IVA).map(([k, v]) => (
                  <option key={k} value={k}>
                    IVA: {v.toLowerCase()}
                  </option>
                ))}
              </select>
              <select aria-label="Filtrar por estado" className={selector} value={estado} onChange={(e) => setEstado(e.target.value)}>
                <option value="">Todos los estados</option>
                {Object.entries(ESTADOS_OBLIGACION).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <select aria-label="Filtrar por concepto" className={selector} value={concepto} onChange={(e) => setConcepto(e.target.value)}>
                <option value="">Todos los conceptos</option>
                {CONCEPTOS.map((c) => (
                  <option key={c} value={c}>
                    {etiquetaConcepto(c)}
                  </option>
                ))}
              </select>
              <select aria-label="Filtrar por máquina de pago" className={selector} value={maquina} onChange={(e) => setMaquina(e.target.value)}>
                <option value="">Todas las máquinas</option>
                {MAQUINAS.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={archivadas} onChange={(e) => setArchivadas(e.target.checked)} />
                Archivadas
              </label>
              {hayFiltros && (
                <button
                  type="button"
                  className={boton}
                  onClick={() => {
                    setBusqueda('')
                    setRegimen('')
                    setIva('')
                    setEstado('')
                    setConcepto('')
                    setMaquina('')
                  }}
                >
                  Limpiar filtros
                </button>
              )}
            </div>

            <section className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Metrica titulo="Empresas visibles" valor={String(filas.length)} />
              <Metrica titulo="Con deuda" valor={String(filas.filter((f) => f.totalDeuda > 0).length)} />
              <Metrica
                titulo={concepto ? `Deuda · ${etiquetaConcepto(concepto)}` : 'Deuda acumulada'}
                valor={formatoCLP(filas.reduce((s, f) => s + f.totalDeuda, 0))}
              />
              <Metrica
                titulo={`Pendiente de ${MESES[periodo.mes - 1]}`}
                valor={formatoCLP(filas.reduce((s, f) => s + f.mes.saldo, 0))}
              />
            </section>

            <div className={`${tarjeta} mt-4 overflow-x-auto`}>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-black/10">
                    <th className={th}>Empresa</th>
                    <th className={th}>Régimen · IVA</th>
                    <th className={th}>Estado del mes</th>
                    <th className={th}>{pestana === 'mes' ? `Pendiente · ${MESES[periodo.mes - 1]}` : 'Deuda por concepto'}</th>
                    <th className={`${th} text-right`}>{pestana === 'mes' ? 'Resumen del período' : 'Suma'}</th>
                    <th />
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {filas.map((f) => {
                    const grupos = sumarPorConcepto(pestana === 'mes' ? f.pendientesMes : f.deuda)
                    const postergacionVencida = (lineasPorEmpresa.get(f.empresa.id) ?? []).find(
                      (l) => l.cargo.concepto === 'POSTERGACION' && l.saldo > 0 && l.anio * 12 + l.mes < actual.anio * 12 + actual.mes,
                    )
                    return (
                      <tr key={f.empresa.id}>
                        <td className={td}>
                          <b>{f.empresa.razon_social}</b>
                          <span className="block text-xs text-gris">{f.empresa.rut ? formatoRut(f.empresa.rut) : 'Sin RUT'}</span>
                          {postergacionVencida && (
                            <span className="mt-1 inline-block rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                              ⚠ Postergación pendiente de {MESES[postergacionVencida.mes - 1]}: {formatoCLP(postergacionVencida.saldo)}
                            </span>
                          )}
                        </td>
                        <td className={`${td} whitespace-nowrap`}>
                          {REGIMENES[f.empresa.regimen].split(' — ')[0]}
                          <span className="block text-xs text-gris">IVA {SITUACIONES_IVA[f.empresa.iva].toLowerCase()}</span>
                        </td>
                        <td className={td}>
                          <InsigniaEstado estado={f.estado} />
                        </td>
                        <td className={td}>
                          {grupos.length ? (
                            grupos.map(([n, v]) => (
                              <span key={n} className="block text-xs">
                                {etiquetaConcepto(n)}: falta {formatoCLP(v)}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-gris">{pestana === 'mes' ? 'Sin conceptos pendientes' : 'Sin deuda'}</span>
                          )}
                        </td>
                        <td className={`${td} whitespace-nowrap text-right`}>
                          {pestana === 'mes' ? (
                            <span className="text-xs">
                              Total <b>{formatoCLP(f.mes.total)}</b>
                              <br />
                              Cancelado <b>{formatoCLP(f.mes.pagado)}</b>
                              <br />
                              <span className="text-azul">
                                Diferencia <b>{formatoCLP(f.mes.saldo)}</b>
                              </span>
                            </span>
                          ) : (
                            <b>{formatoCLP(f.totalDeuda)}</b>
                          )}
                        </td>
                        <td className={`${td} text-right`}>
                          <button type="button" className={boton} onClick={() => setFichaId(f.empresa.id)}>
                            Ver ficha
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                  {!cargando && filas.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-3 py-8 text-center text-gris">
                        {hayFiltros ? 'Ninguna empresa coincide con los filtros.' : 'Aún no hay empresas. Agrega la primera.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {modoLocal && (
        <p className="mt-6 text-xs text-gris">
          Datos ficticios guardados solo en este navegador.{' '}
          <button
            type="button"
            className="underline"
            onClick={() =>
              confirm('¿Borrar los datos de prueba de este navegador y generarlos de nuevo?') &&
              ejecutar(restablecerDatosDePrueba, 'Datos de prueba restablecidos')
            }
          >
            Restablecer datos de prueba
          </button>
        </p>
      )}

      {ficha && (
        <FichaEmpresa
          empresa={ficha}
          periodo={periodo}
          actual={actual}
          datos={datos}
          lineas={lineasPorEmpresa.get(ficha.id) ?? []}
          version={version}
          ejecutar={ejecutar}
          avisar={setAviso}
          onCerrar={() => setFichaId(null)}
          onEditar={() => setFormulario(ficha)}
          onReporte={() => setReporteId(ficha.id)}
          onAbrirServicio={(servicioId, tipo) => setServicioAbierto({ empresaId: ficha.id, servicioId, tipo })}
        />
      )}
      {reporte && (
        <ReporteAnual
          key={reporte.id}
          empresa={reporte}
          lineas={lineasPorEmpresa.get(reporte.id) ?? []}
          anioInicial={periodo.anio}
          actual={actual}
          orden={filas.map((f) => f.empresa)}
          onCambiar={(e) => {
            setReporteId(e.id)
            if (fichaId) setFichaId(e.id)
          }}
          onCerrar={() => setReporteId(null)}
        />
      )}
      {servicioAbierto &&
        (() => {
          const empresa = datos.empresas.find((e) => e.id === servicioAbierto.empresaId)
          const servicio = servicioAbierto.servicioId ? datos.servicios.find((s) => s.id === servicioAbierto.servicioId) ?? null : null
          if (!empresa || (servicioAbierto.servicioId && !servicio)) return null
          return (
            <FichaServicio
              key={`${servicioAbierto.servicioId ?? 'nuevo'}-${servicioAbierto.tipo}`}
              datos={datos}
              empresa={empresa}
              servicio={servicio}
              tipoNuevo={servicioAbierto.tipo}
              ejecutar={ejecutar}
              avisar={setAviso}
              onCerrar={() => setServicioAbierto(null)}
            />
          )
        })()}
      {formulario && (
        <EmpresaForm
          empresa={formulario === 'nueva' ? null : formulario}
          onGuardar={(b) => {
            // Honorarios ya registrados antes del inicio de servicios: se ofrece quitarlos.
            const inicio = b.id ? inicioServicios(b) : null
            const anteriores = inicio && b.id ? honorariosAntesDelInicio(datos, b.id, inicio).filter((c) => c.monto > 0) : []
            const n = anteriores.length
            const quitar =
              n > 0 &&
              confirm(
                `Inicio de servicios: ${MESES[inicio!.mes - 1]} ${inicio!.anio}.\n\n` +
                  `Hay ${n} honorario${n === 1 ? '' : 's'} registrado${n === 1 ? '' : 's'} antes de esa fecha ` +
                  `(${anteriores.map((c) => `${MESES[c.mes - 1].slice(0, 3)} ${c.anio}`).join(', ')}; total ${formatoCLP(anteriores.reduce((s, c) => s + c.monto, 0))}).\n\n` +
                  '¿Quitarlos de los cobros?\n\n' +
                  'Aceptar = quitar esos honorarios. Los pagos y abonos se conservan y los demás conceptos de esos meses no cambian.\n' +
                  'Cancelar = guardar la fecha y mantenerlos.',
              )
            return ejecutar(() => guardarEmpresa(datos, b, { quitarHonorariosAnteriores: quitar }))
          }}
          onCerrar={() => setFormulario(null)}
        />
      )}
      <Aviso texto={aviso} onCerrar={() => setAviso('')} />
    </div>
  )
}
