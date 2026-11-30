import { useAviso } from '../../lib/avisos'
import { useMemo, useState } from 'react'
import { Modal, boton } from '../../components/ui'
import { formatoCLP, formatoRut } from '../../lib/formato'
import type { Empresa } from '../../types/datos'
import { MESES, estadoDeCelda, etiquetaConcepto, reporteAnual, type Linea, type Periodo } from './calculos'
import { copiarImagen, imagenReporteAnual } from './imagenes'

interface Props {
  empresa: Empresa
  lineas: Linea[]
  anioInicial: number
  actual: Periodo
  /** Empresas en el orden del listado, para pasar a la anterior o siguiente. */
  orden: Empresa[]
  onCambiar: (e: Empresa) => void
  onCerrar: () => void
}

const COLOR = { parcial: 'bg-amber-100', pagado: 'bg-emerald-100', pendiente: 'bg-rosado', '': '' }

export function ReporteAnual({ empresa, lineas, anioInicial, actual, orden, onCambiar, onCerrar }: Props) {
  const [anio, setAnio] = useState(anioInicial)
  const [ganancias, setGanancias] = useState(false)
  const [aviso, setAviso] = useAviso()
  const r = useMemo(() => reporteAnual(lineas, anio), [lineas, anio])
  const meses = MESES.map((nombre, indice) => ({ nombre, indice })).filter(
    (m) => r.primerMes >= 0 && m.indice >= r.primerMes,
  )
  const anios = [...new Set([actual.anio, anio, ...lineas.map((l) => l.anio)])].sort((a, b) => b - a)
  const posicion = orden.findIndex((e) => e.id === empresa.id)
  const imagen = () =>
    imagenReporteAnual(r, { empresa: empresa.razon_social, rut: formatoRut(empresa.rut), anio, actual, ganancias })
  const celda = 'border border-black/10 px-2 py-1.5 text-right align-top'

  return (
    <Modal
      titulo={`TRIBUTEK | REPORTE ANUAL ${anio}`}
      subtitulo={`${empresa.razon_social} · ${formatoRut(empresa.rut)}`}
      onCerrar={onCerrar}
      ancho="max-w-6xl"
    >
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <button type="button" className={boton} disabled={posicion <= 0} onClick={() => onCambiar(orden[posicion - 1])}>
          ← Anterior
        </button>
        <span className="text-gris">
          {posicion + 1} / {orden.length}
        </span>
        <button type="button" className={boton} disabled={posicion < 0 || posicion >= orden.length - 1} onClick={() => onCambiar(orden[posicion + 1])}>
          Siguiente →
        </button>
        <label className="ml-auto flex items-center gap-2">
          Año
          <select className="rounded-lg border border-black/15 px-2 py-2" value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
            {anios.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <button type="button" className={boton} aria-pressed={ganancias} onClick={() => setGanancias(!ganancias)}>
          {ganancias ? 'Ocultar ganancias' : 'Ver ganancias'}
        </button>
        <button
          type="button"
          className={boton}
          onClick={async () => setAviso((await copiarImagen(imagen())) ? 'Imagen copiada' : 'No se pudo copiar la imagen. Revisa los permisos del navegador.')}
        >
          Copiar imagen
        </button>
      </div>
      <p className="mb-2 text-xs text-gris">Total por servicio · Verde: pagado · Rosado: pendiente · Amarillo: abono parcial.</p>

      {meses.length === 0 ? (
        <p className="text-sm text-gris">No hay montos registrados para esta empresa en el año seleccionado.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-azul text-white">
                <th className="px-2 py-2 text-left">Servicio</th>
                {meses.map((m) => (
                  <th key={m.indice} className="px-2 py-2 text-right" title={m.nombre}>
                    {(meses.length > 8 ? m.nombre.slice(0, 3) : m.nombre).toUpperCase()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.filas.map((f) => (
                <tr key={f.nombre}>
                  <th className="border border-black/10 bg-gris-claro px-2 py-1.5 text-left">{etiquetaConcepto(f.nombre)}</th>
                  {meses.map((m) => {
                    const v = f.celdas[m.indice]
                    return (
                      <td key={m.indice} className={`${celda} ${COLOR[estadoDeCelda(v, anio, m.indice + 1, actual)]}`}>
                        {v.monto || v.pagado ? (
                          <>
                            <b>{formatoCLP(v.monto)}</b>
                            {v.pagado > 0 && v.saldo > 0 && (
                              <span className="block text-[11px]">
                                Abonado: {formatoCLP(v.pagado)}
                                <br />
                                Saldo: {formatoCLP(v.saldo)}
                              </span>
                            )}
                            {!!v.detalles?.length && <span className="block text-[11px] italic text-tinta/70">{v.detalles.join(', ')}</span>}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot className="font-semibold">
              <tr>
                <th className="border border-black/10 px-2 py-1.5 text-left text-azul">Total</th>
                {meses.map((m) => (
                  <td key={m.indice} className={celda}>
                    {formatoCLP(r.totales[m.indice].monto)}
                  </td>
                ))}
              </tr>
              {ganancias && (
                <tr>
                  <th className="border border-black/10 px-2 py-1.5 text-left text-azul">Ganancias</th>
                  {meses.map((m) => (
                    <td key={m.indice} className={`${celda} bg-rosado`}>
                      {formatoCLP(r.ganancias[m.indice])}
                    </td>
                  ))}
                </tr>
              )}
              {(['pagado', 'saldo'] as const).map((k) => (
                <tr key={k}>
                  <th className="border border-black/10 px-2 py-1.5 text-left text-azul">{k === 'pagado' ? 'Abonado' : 'Saldo'}</th>
                  {meses.map((m) => (
                    <td key={m.indice} className={celda}>
                      {formatoCLP(r.totales[m.indice][k])}
                    </td>
                  ))}
                </tr>
              ))}
            </tfoot>
          </table>
        </div>
      )}
      {ganancias && (
        <p className="mt-2 text-xs text-gris">
          Ganancias: suma de los montos registrados por honorarios, formalización, modificación, término de giro,
          asesorías y cobranza, pagados o pendientes. No descuenta gastos ni incluye impuestos, cotizaciones,
          convenios u otros montos sin clasificar.
        </p>
      )}
      <p className="mt-2 text-xs text-gris">Solo consulta. Desglose únicamente en abonos parciales.</p>
      <p role="status" className="mt-1 text-sm text-azul">
        {aviso}
      </p>
    </Modal>
  )
}
