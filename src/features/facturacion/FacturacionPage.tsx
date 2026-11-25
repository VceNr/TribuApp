import { useMemo, useState, type ReactNode } from 'react'
import { Metrica, boton, botonPrimario, campo, campoCorto, tarjeta } from '../../components/ui'
import { useDatos, useEjecutar } from '../../datos/useDatos'
import { formatoCLP, formatoRut } from '../../lib/formato'
import type { FacturacionItem } from '../../types/datos'
import { MESES, periodoChile } from '../obligaciones/calculos'
import { agregarOtroServicio, eliminarOtroServicio, guardarItem, guardarTotalSii } from './acciones'
import { buscarFacturas, estaFacturado, filasDelPeriodo, totalValido } from './calculos'
import { FilaFactura } from './FilaFactura'

const th = 'px-2 py-2 text-left text-xs font-medium text-gris'

function Tabla({ children, vacio }: { children: ReactNode[]; vacio: string }) {
  return (
    <div className={`${tarjeta} overflow-x-auto`}>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-black/10">
            {['Nombre', 'RUT', 'Honorarios', 'Glosa', 'N.º factura', 'Fecha', 'Estado / NC', 'Observación', ''].map((t) => (
              <th key={t} className={th}>
                {t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-black/5">
          {children.length ? (
            children
          ) : (
            <tr>
              <td colSpan={9} className="px-3 py-6 text-center text-gris">
                {vacio}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

export function FacturacionPage() {
  const { datos, cargando } = useDatos()
  const { ejecutar, aviso, setAviso } = useEjecutar()
  const actual = useMemo(() => periodoChile(), [])
  const [periodo, setPeriodo] = useState(actual)
  const [texto, setTexto] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [soloFacturados, setSoloFacturados] = useState(false)
  const [soloPendientes, setSoloPendientes] = useState(false)

  const { mensuales, otros } = useMemo(() => filasDelPeriodo(datos, periodo, actual), [datos, periodo, actual])
  const visible = (f: FacturacionItem) =>
    (!soloFacturados || estaFacturado(f)) && (!soloPendientes || (!estaFacturado(f) && f.estado === 'PENDIENTE'))
  const totalMensual = totalValido(mensuales)
  const totalOtros = totalValido(otros)
  const total = totalMensual + totalOtros
  const totalSii = datos.facturacion_periodos.find((p) => p.anio === periodo.anio && p.mes === periodo.mes)?.total_sii ?? 0
  const diferencia = total - totalSii
  const pendientes = [...mensuales, ...otros].filter((f) => !estaFacturado(f) && f.estado === 'PENDIENTE').length
  const resultados = useMemo(() => buscarFacturas(datos, busqueda), [datos, busqueda])
  const anios = [...new Set([actual.anio - 1, actual.anio, actual.anio + 1, ...datos.facturacion_items.map((f) => f.anio)])].sort()
  const clavePeriodo = `${periodo.anio}-${periodo.mes}`

  const fila = (f: FacturacionItem) => (
    <FilaFactura
      key={`${clavePeriodo}-${f.tipo === 'mensual' ? f.empresa_id : f.id}`}
      item={f}
      empresas={datos.empresas.filter((e) => e.activa)}
      onGuardar={(b) => ejecutar(() => guardarItem(b), 'Guardado automático')}
      onEliminar={(x) => ejecutar(() => eliminarOtroServicio(x), 'Servicio eliminado')}
    />
  )

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-azul">
            Facturación — {MESES[periodo.mes - 1]} {periodo.anio}
          </h1>
          <p className="text-sm text-gris">Prepara, registra y cuadra los documentos con el SII sin perder el histórico.</p>
        </div>
        <div className="flex gap-2">
          <select aria-label="Mes de facturación" className={campoCorto} value={periodo.mes} onChange={(e) => setPeriodo({ ...periodo, mes: Number(e.target.value) })}>
            {MESES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select aria-label="Año de facturación" className={campoCorto} value={periodo.anio} onChange={(e) => setPeriodo({ ...periodo, anio: Number(e.target.value) })}>
            {anios.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>
      </div>

      <section className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metrica titulo="Pendientes de facturar" valor={String(pendientes)} />
        <Metrica titulo="Servicios mensuales" valor={formatoCLP(totalMensual)} />
        <Metrica titulo="Otros servicios" valor={formatoCLP(totalOtros)} />
        <Metrica titulo="Total facturación válida" valor={formatoCLP(total)} />
      </section>

      <form
        className="mt-4 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          setBusqueda(texto.trim())
        }}
      >
        <input
          aria-label="Buscar factura"
          placeholder="Buscar factura: empresa, RUT, N.º de factura o nota de crédito…"
          className={`${campo} max-w-md`}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <button type="submit" className={botonPrimario}>
          Buscar
        </button>
        {busqueda && (
          <button
            type="button"
            className={boton}
            onClick={() => {
              setTexto('')
              setBusqueda('')
            }}
          >
            Limpiar
          </button>
        )}
        <label className="ml-auto flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={soloPendientes}
            onChange={(e) => {
              setSoloPendientes(e.target.checked)
              if (e.target.checked) setSoloFacturados(false)
            }}
          />
          Solo pendientes
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={soloFacturados}
            onChange={(e) => {
              setSoloFacturados(e.target.checked)
              if (e.target.checked) setSoloPendientes(false)
            }}
          />
          Solo facturados
        </label>
      </form>

      {busqueda && (
        <section className={`${tarjeta} mt-3 p-4`}>
          <p className="text-sm">
            <b>Resultados para «{busqueda}»</b> · {resultados.length} coincidencia{resultados.length === 1 ? '' : 's'}
          </p>
          <ul className="mt-2 divide-y divide-black/5 text-sm">
            {resultados.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  className="flex w-full flex-wrap items-center justify-between gap-2 py-2 text-left hover:bg-gris-claro"
                  onClick={() => setPeriodo({ anio: f.anio, mes: f.mes })}
                >
                  <span>
                    <b>{f.nombre}</b> <span className="text-gris">{f.rut ? formatoRut(f.rut) : 'Sin RUT'}</span>
                  </span>
                  <span>
                    Factura {f.numero_factura || '—'}
                    {f.numero_nota_credito && ` · NC ${f.numero_nota_credito}`} · {f.estado}
                  </span>
                  <span>
                    {formatoCLP(f.monto)} · {MESES[f.mes - 1]} {f.anio} →
                  </span>
                </button>
              </li>
            ))}
            {resultados.length === 0 && <li className="py-2 text-gris">No encontramos facturas con ese dato.</li>}
          </ul>
        </section>
      )}

      <h2 className="mb-1 mt-6 text-sm font-semibold text-azul">Servicios mensuales</h2>
      <p className="mb-2 text-xs text-gris">
        Aparecen todas las empresas activas. Nombre, RUT y honorario quedan congelados al facturar o al cambiar el
        monto a mano. Los cambios se guardan al salir de la fila.
      </p>
      <Tabla vacio={cargando ? 'Cargando…' : 'No hay empresas para este período.'}>{mensuales.filter(visible).map(fila)}</Tabla>

      <div className="mb-2 mt-6 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-azul">Otros servicios</h2>
          <p className="text-xs text-gris">
            Formalizaciones, modificaciones, Operación Renta u otros trabajos. Los registrados en Obligación mensual llegan
            aquí sin monto.
          </p>
        </div>
        <button type="button" className={botonPrimario} onClick={() => ejecutar(() => agregarOtroServicio(periodo), 'Servicio agregado')}>
          + Agregar servicio
        </button>
      </div>
      <Tabla vacio="Aún no hay otros servicios en este período.">{otros.filter(visible).map(fila)}</Tabla>

      <section className="mt-6 grid gap-3 sm:grid-cols-3">
        <article className={`${tarjeta} p-4`}>
          <p className="text-xs text-gris">Total facturación válida</p>
          <p className="mt-1 text-xl font-semibold text-azul">{formatoCLP(total)}</p>
          <p className="text-xs text-gris">Las facturas anuladas por NC no se suman.</p>
        </article>
        <article className={`${tarjeta} p-4`}>
          <label className="text-xs text-gris">
            Total según SII
            <input
              key={clavePeriodo}
              type="number"
              min={0}
              placeholder="$ 0"
              className={`${campo} mt-1`}
              defaultValue={totalSii || ''}
              onBlur={(e) => Number(e.target.value) !== totalSii && ejecutar(() => guardarTotalSii(datos, periodo, Number(e.target.value)))}
            />
          </label>
        </article>
        <article className={`${tarjeta} p-4 ${diferencia === 0 ? 'bg-emerald-50' : 'bg-rosado'}`}>
          <p className="text-xs text-gris">Diferencia</p>
          <p className="mt-1 text-sm font-semibold">
            {diferencia === 0 ? '✅ CUADRADO — DIFERENCIA $0' : `⚠️ EXISTE UNA DIFERENCIA DE ${formatoCLP(Math.abs(diferencia))}`}
          </p>
        </article>
      </section>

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
