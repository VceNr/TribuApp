import { useState } from 'react'
import { BarraAvance, COLOR_F29, Modal, boton, botonPeligro, campo, campoCorto, tarjeta } from '../../components/ui'
import type { Ejecutar } from '../../datos/useDatos'
import { formatoCLP, formatoFecha, formatoRut, limpiarRut } from '../../lib/formato'
import {
  ESTADOS_F29,
  ESTADOS_SERVICIO,
  type Datos,
  type Empresa,
  type EstadoF29,
  type Obligacion,
  type Pago,
} from '../../types/datos'
import { estaFacturado } from '../facturacion/calculos'
import { editarPago, eliminarPago, guardarF29, type CambioF29 } from './acciones'
import { MESES, PAGO_TODO, TIPOS_SERVICIO, etiquetaConcepto, hoyChile, type Linea, type Periodo } from './calculos'
import { avanceServicio, estadoDeServicio, lineasPorEmpresaDe, pagadoPorCuota } from './servicios'
import { EditorPago } from './EditorPago'
import { copiarImagen, imagenPagos } from './imagenes'

interface Props {
  datos: Datos
  ejecutar: Ejecutar
  avisar: (texto: string) => void
  onAbrir: (e: Empresa) => void
}

const th = 'px-3 py-2 text-left text-xs font-medium text-gris'
const td = 'px-3 py-2 align-top'
const coincide = (e: Empresa | undefined, q: string) =>
  !q || `${e?.razon_social} ${e?.rut} ${limpiarRut(e?.rut ?? '')}`.toLowerCase().includes(q.toLowerCase())

/** Historial global de pagos y abonos. */
export function PestanaPagos({ datos, ejecutar, avisar }: Props) {
  const [q, setQ] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [enEdicion, setEnEdicion] = useState<Pago | null>(null)
  const empresas = new Map(datos.empresas.map((e) => [e.id, e]))
  const filas = datos.pagos
    .filter((p) => coincide(empresas.get(p.empresa_id), q) && (!desde || p.fecha >= desde) && (!hasta || p.fecha <= hasta))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado_en.localeCompare(a.creado_en))

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        <input aria-label="Buscar empresa" placeholder="Buscar empresa o RUT…" className={`${campo} max-w-xs`} value={q} onChange={(e) => setQ(e.target.value)} />
        <input type="date" aria-label="Desde" className={campoCorto} value={desde} onChange={(e) => setDesde(e.target.value)} />
        <input type="date" aria-label="Hasta" className={campoCorto} value={hasta} onChange={(e) => setHasta(e.target.value)} />
        <button
          type="button"
          className={boton}
          onClick={async () =>
            avisar(
              (await copiarImagen(imagenPagos(filas.map((pago) => ({ pago, empresa: empresas.get(pago.empresa_id)?.razon_social ?? '' })))))
                ? '✅ Imagen de pagos copiada'
                : '❌ Tu navegador no permite copiar imágenes',
            )
          }
        >
          Copiar pagos como imagen
        </button>
      </div>
      <div className={`${tarjeta} overflow-x-auto`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-black/10">
              <th className={th}>Fecha</th>
              <th className={th}>Empresa</th>
              <th className={`${th} text-right`}>Monto</th>
              <th className={th}>Concepto</th>
              <th className={th}>Glosa</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {filas.map((p) => (
              <tr key={p.id}>
                <td className={td}>{formatoFecha(p.fecha)}</td>
                <td className={td}>
                  {empresas.get(p.empresa_id)?.razon_social}
                  <span className="block text-xs text-gris">
                    {MESES[p.mes - 1]} {p.anio}
                  </span>
                </td>
                <td className={`${td} text-right font-semibold`}>{formatoCLP(p.monto)}</td>
                <td className={td}>{p.concepto_destino === PAGO_TODO ? 'Pago todo' : etiquetaConcepto(p.concepto_destino)}</td>
                <td className={td}>{p.glosa || '—'}</td>
                <td className={`${td} whitespace-nowrap text-right`}>
                  <button type="button" className={boton} onClick={() => setEnEdicion(p)}>
                    Editar
                  </button>{' '}
                  <button type="button" className={botonPeligro} onClick={() => confirm('¿Eliminar este pago?') && ejecutar(() => eliminarPago(p.id), 'Pago eliminado')}>
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
            {filas.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-gris">
                  No hay pagos con esos filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm">
        Total recibido: <b>{formatoCLP(filas.reduce((s, p) => s + p.monto, 0))}</b>
      </p>
      <p className="text-xs text-gris">Resumen informativo de pagos registrados. No reemplaza un comprobante tributario.</p>

      {enEdicion && (
        <Modal titulo="Editar pago o abono" subtitulo={empresas.get(enEdicion.empresa_id)?.razon_social} onCerrar={() => setEnEdicion(null)}>
          <EditorPago
            inicial={enEdicion}
            textoBoton="Guardar cambios"
            onGuardar={async (b) => {
              const ok = await ejecutar(() => editarPago(enEdicion, b))
              if (ok) setEnEdicion(null)
              return ok
            }}
          />
        </Modal>
      )}
    </>
  )
}

const COLOR_POSTERGACION = {
  pagada: 'bg-emerald-100 text-emerald-800',
  vencida: 'bg-red-100 text-red-800',
  próxima: 'bg-amber-100 text-amber-800',
  vigente: 'bg-gris-claro text-tinta/70',
}

/** Postergaciones: cargos «Postergación» de todas las empresas, con su saldo real. */
export function PestanaPostergaciones({ datos, lineasPorEmpresa, onAbrir }: Props & { lineasPorEmpresa: Map<string, Linea[]> }) {
  const hoy = hoyChile()
  const enOchoDias = hoyChile(new Date(Date.now() + 8 * 86400000))
  const filas = datos.empresas
    .flatMap((empresa) =>
      (lineasPorEmpresa.get(empresa.id) ?? [])
        .filter((l) => l.cargo.concepto === 'POSTERGACION' && l.cargo.monto > 0)
        .map((linea) => {
          const vence = linea.cargo.vencimiento
          const estado: keyof typeof COLOR_POSTERGACION =
            linea.saldo === 0 ? 'pagada' : vence && vence < hoy ? 'vencida' : vence && vence <= enOchoDias ? 'próxima' : 'vigente'
          return { empresa, linea, estado }
        }),
    )
    .sort((a, b) => (a.linea.cargo.vencimiento ?? '').localeCompare(b.linea.cargo.vencimiento ?? ''))

  return (
    <>
      <p className="mb-3 text-sm text-gris">
        Se crean desde la ficha de la empresa al marcar «Impuestos postergados este mes». Se pagan como cualquier
        otro concepto, así la deuda queda registrada una sola vez.
      </p>
      <div className={`${tarjeta} overflow-x-auto`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-black/10">
              <th className={th}>Empresa</th>
              <th className={th}>Origen</th>
              <th className={`${th} text-right`}>Monto</th>
              <th className={th}>Vencimiento</th>
              <th className={`${th} text-right`}>Saldo</th>
              <th className={th}>Estado</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {filas.map(({ empresa, linea, estado }) => (
              <tr key={linea.cargo.id}>
                <td className={td}>{empresa.razon_social}</td>
                <td className={td}>{linea.cargo.nota || '—'}</td>
                <td className={`${td} text-right`}>{formatoCLP(linea.cargo.monto)}</td>
                <td className={td}>{linea.cargo.vencimiento ? formatoFecha(linea.cargo.vencimiento) : `${MESES[linea.mes - 1]} ${linea.anio}`}</td>
                <td className={`${td} text-right font-semibold`}>{formatoCLP(linea.saldo)}</td>
                <td className={td}>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${COLOR_POSTERGACION[estado]}`}>{estado}</span>
                </td>
                <td className={`${td} text-right`}>
                  <button type="button" className={boton} onClick={() => onAbrir(empresa)}>
                    Ver ficha
                  </button>
                </td>
              </tr>
            ))}
            {filas.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-gris">
                  No hay postergaciones registradas.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}

/** Formalizaciones, modificaciones, términos de giro y Operación Renta de todas las empresas. */
export function PestanaServicios({ datos, onAbrirServicio }: Props & { onAbrirServicio: (servicioId: string) => void }) {
  const empresas = new Map(datos.empresas.map((e) => [e.id, e]))
  const lineas = lineasPorEmpresaDe(datos, [...new Set(datos.servicios.map((s) => s.empresa_id))])
  const pagado = pagadoPorCuota(datos, lineas)
  const [estado, setEstado] = useState('')
  const [tipo, setTipo] = useState('')
  const filas = [...datos.servicios]
    .filter((s) => (!estado || estadoDeServicio(s) === estado) && (!tipo || s.tipo === tipo))
    .sort((a, b) => b.fecha.localeCompare(a.fecha))

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <select aria-label="Filtrar por tipo de servicio" className={campoCorto} value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="">Todos los servicios</option>
          {TIPOS_SERVICIO.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select aria-label="Filtrar por estado" className={campoCorto} value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="">Todos los estados</option>
          {Object.entries(ESTADOS_SERVICIO).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <p className="text-xs text-gris">Los servicios se registran desde la ficha de cada empresa.</p>
      </div>
      <div className={`${tarjeta} overflow-x-auto`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-black/10">
              <th className={th}>Empresa</th>
              <th className={th}>Servicio</th>
              <th className={th}>Avance</th>
              <th className={th}>Estado</th>
              <th className={`${th} text-right`}>Valor total</th>
              <th className={th}>Cuotas pagadas</th>
              <th className={th}>Facturación</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {filas.map((s) => {
              const empresa = empresas.get(s.empresa_id)
              const item = datos.facturacion_items.find((f) => f.servicio_id === s.id)
              const cuotas = datos.servicio_cuotas.filter((c) => c.servicio_id === s.id)
              const pagadas = cuotas.filter((c) => c.monto > 0 && (pagado.get(c.id) ?? 0) >= c.monto).length
              return (
                <tr key={s.id}>
                  <td className={td}>
                    {empresa?.razon_social}
                    <span className="block text-xs text-gris">Registrado el {formatoFecha(s.fecha)}</span>
                  </td>
                  <td className={td}>{s.tipo}</td>
                  <td className={`${td} min-w-36`}>
                    <BarraAvance porcentaje={avanceServicio(s).porcentaje} etiqueta={`Avance de ${s.tipo}`} />
                  </td>
                  <td className={td}>{ESTADOS_SERVICIO[estadoDeServicio(s)]}</td>
                  <td className={`${td} text-right tabular-nums`}>{s.valor_total ? formatoCLP(s.valor_total) : '—'}</td>
                  <td className={td}>{cuotas.length ? `${pagadas} de ${cuotas.length}` : '—'}</td>
                  <td className={td}>
                    {item ? (estaFacturado(item) ? `Factura ${item.numero_factura || item.factura_reemplazo}` : 'Pendiente') : '—'}
                  </td>
                  <td className={`${td} text-right`}>
                    <button type="button" className={boton} onClick={() => onAbrirServicio(s.id)}>
                      Ver ficha
                    </button>
                  </td>
                </tr>
              )
            })}
            {filas.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-gris">
                  {estado || tipo ? 'Ningún servicio coincide con los filtros.' : 'Aún no hay servicios registrados.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}

/** Fila editable del control de F29: guarda cada cambio al momento. */
function FilaF29({
  empresa,
  ob,
  periodo,
  datos,
  ejecutar,
}: {
  empresa: Empresa
  ob: Obligacion | undefined
  periodo: Periodo
  datos: Datos
  ejecutar: Ejecutar
}) {
  const estado: EstadoF29 = ob?.f29_estado ?? 'pendiente'
  const [notas, setNotas] = useState(ob?.f29_notas ?? '')
  const guardar = (cambio: CambioF29, mensaje = 'F29 actualizado') => ejecutar(() => guardarF29(datos, empresa.id, periodo, cambio), mensaje)

  return (
    <tr>
      <td className={td}>
        <b>{empresa.razon_social}</b>
      </td>
      <td className={`${td} whitespace-nowrap`}>{empresa.rut ? formatoRut(empresa.rut) : 'Sin RUT'}</td>
      <td className={`${td} whitespace-nowrap`}>
        {MESES[periodo.mes - 1]} {periodo.anio}
      </td>
      <td className={td}>
        <select
          aria-label={`Estado del F29 de ${empresa.razon_social}`}
          className={`rounded-full border-0 px-3 py-1 text-xs font-medium ${COLOR_F29[estado]}`}
          value={estado}
          onChange={(e) => guardar({ f29_estado: e.target.value as EstadoF29 })}
        >
          {Object.entries(ESTADOS_F29).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </td>
      <td className={td}>
        <input
          type="date"
          aria-label={`Fecha de envío del F29 de ${empresa.razon_social}`}
          className="rounded border border-black/15 px-2 py-1 text-xs disabled:bg-gris-claro"
          disabled={estado !== 'enviado'}
          value={ob?.f29_fecha ?? ''}
          onChange={(e) => guardar({ f29_fecha: e.target.value || null })}
        />
      </td>
      <td className={td}>
        <input
          aria-label={`Observaciones del F29 de ${empresa.razon_social}`}
          placeholder="Observaciones"
          maxLength={300}
          className="w-full min-w-40 rounded border border-black/15 px-2 py-1 text-xs"
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          onBlur={() => notas.trim() !== (ob?.f29_notas ?? '') && guardar({ f29_notas: notas }, 'Observación guardada')}
        />
      </td>
    </tr>
  )
}

/**
 * Control del F29 por empresa y período, independiente del cobro: marcar un F29
 * no cambia el estado de pago, y un pago no marca el F29.
 */
export function PestanaF29({ datos, ejecutar, periodo, version }: Props & { periodo: Periodo; version: number }) {
  const [q, setQ] = useState('')
  const [estado, setEstado] = useState('')
  const activas = datos.empresas.filter((e) => e.activa).sort((a, b) => a.razon_social.localeCompare(b.razon_social, 'es'))
  const obDe = (e: Empresa) =>
    datos.obligaciones.find((o) => o.empresa_id === e.id && o.anio === periodo.anio && o.mes === periodo.mes)
  const estadoDe = (e: Empresa): EstadoF29 => obDe(e)?.f29_estado ?? 'pendiente'
  const cuenta = (s: EstadoF29) => activas.filter((e) => estadoDe(e) === s).length
  const filas = activas.filter((e) => coincide(e, q) && (!estado || estadoDe(e) === estado))

  return (
    <>
      <section className="mb-3 grid grid-cols-3 gap-3">
        {(Object.keys(ESTADOS_F29) as EstadoF29[]).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={estado === s}
            onClick={() => setEstado(estado === s ? '' : s)}
            className={`${tarjeta} p-4 text-left ${estado === s ? 'ring-2 ring-azul' : ''}`}
          >
            <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${COLOR_F29[s]}`}>{ESTADOS_F29[s]}</span>
            <span className="mt-1 block text-2xl font-semibold text-azul">{cuenta(s)}</span>
          </button>
        ))}
      </section>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input aria-label="Buscar empresa" placeholder="Buscar empresa o RUT…" className={`${campo} max-w-xs`} value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Filtrar por estado del F29" className={campoCorto} value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="">Todos los estados</option>
          {Object.entries(ESTADOS_F29).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <p className="text-xs text-gris">
          Período tributario {MESES[periodo.mes - 1]} {periodo.anio}. Cambia el mes y el año arriba.
        </p>
      </div>
      <div className={`${tarjeta} overflow-x-auto`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-black/10">
              <th className={th}>Empresa</th>
              <th className={th}>RUT</th>
              <th className={th}>Período tributario</th>
              <th className={th}>Estado del F29</th>
              <th className={th}>Fecha de envío</th>
              <th className={th}>Observaciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {filas.map((e) => (
              <FilaF29
                key={`${e.id}-${periodo.anio}-${periodo.mes}-${version}`}
                empresa={e}
                ob={obDe(e)}
                periodo={periodo}
                datos={datos}
                ejecutar={ejecutar}
              />
            ))}
            {filas.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-gris">
                  Ninguna empresa coincide con los filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-gris">
        El F29 es independiente del cobro: marcarlo como enviado no cambia el estado de pago, y registrar un pago no lo
        marca como enviado.
      </p>
    </>
  )
}
