import { useMemo, useState } from 'react'
import {
  BarraAvance,
  COLOR_TAREA,
  ESTADOS_TAREA,
  Modal,
  boton,
  botonPeligro,
  botonPrimario,
  campo,
  campoCorto,
  etiqueta,
} from '../../components/ui'
import type { Ejecutar } from '../../datos/useDatos'
import { formatoCLP, formatoFecha } from '../../lib/formato'
import {
  ESTADOS_SERVICIO,
  type Datos,
  type Empresa,
  type EstadoServicio,
  type EstadoTarea,
  type Servicio,
} from '../../types/datos'
import { estaFacturado } from '../facturacion/calculos'
import { eliminarServicio, guardarServicio, impactoEliminarServicio } from './acciones'
import { MESES, conceptoDeServicio, etiquetaConcepto, hoyChile, periodoChile, type Periodo } from './calculos'
import {
  avanceServicio,
  cobrosManuales,
  cuotasConPago,
  distribuirCuotas,
  estadoDeServicio,
  FACTURA_EN_ULTIMA_CUOTA,
  periodoDeFacturacion,
  tareasDe,
  type CuotaBorrador,
} from './servicios'

interface Props {
  datos: Datos
  empresa: Empresa
  /** Servicio existente, o null para registrar uno nuevo del tipo indicado. */
  servicio: Servicio | null
  tipoNuevo?: string
  ejecutar: Ejecutar
  avisar: (texto: string) => void
  onCerrar: () => void
}

const DIA_VENCIMIENTO = 20

/** Ficha propia de un servicio: checklist con semáforo, avance, cuotas y observaciones. */
export function FichaServicio({ datos, empresa, servicio, tipoNuevo = '', ejecutar, avisar, onCerrar }: Props) {
  const tipo = servicio?.tipo ?? tipoNuevo
  const tareas = tareasDe(tipo)
  const concepto = conceptoDeServicio(tipo)
  const hoy = periodoChile()

  const existentes = useMemo(() => (servicio ? cuotasConPago(datos, servicio) : []), [datos, servicio])
  const pagadoDe = new Map(existentes.map((c) => [c.id, c.pagado]))
  const primeraInicial: Periodo = existentes[0] ? { anio: existentes[0].anio, mes: existentes[0].mes } : hoy
  const diaInicial = existentes[0]?.vencimiento ? Number(existentes[0].vencimiento.slice(8, 10)) : DIA_VENCIMIENTO

  const [checklist, setChecklist] = useState<Record<string, EstadoTarea>>(servicio?.checklist ?? {})
  const [estado, setEstado] = useState<EstadoServicio>(servicio?.estado ?? 'pendiente')
  const [notas, setNotas] = useState(servicio?.notas ?? '')
  const [total, setTotal] = useState(servicio?.valor_total ?? 0)
  const [cantidad, setCantidad] = useState(existentes.length || 1)
  const [primera, setPrimera] = useState<Periodo>(primeraInicial)
  const [dia, setDia] = useState(diaInicial)
  const [cuotas, setCuotas] = useState<CuotaBorrador[]>(() =>
    existentes.map((c) => ({ id: c.id, numero: c.numero, anio: c.anio, mes: c.mes, monto: c.monto, vencimiento: c.vencimiento, bloqueada: c.bloqueada })),
  )
  const [guardando, setGuardando] = useState(false)

  const borrador = { tipo, checklist, estado }
  const avance = avanceServicio(borrador)
  const estadoFinal = estadoDeServicio(borrador)
  const suma = cuotas.reduce((s, c) => s + (Number(c.monto) || 0), 0)
  const diferencia = total - suma
  const item = servicio ? datos.facturacion_items.find((f) => f.servicio_id === servicio.id) : undefined
  // Montos digitados a mano en esos meses (lo que aportan las cuotas ya está descontado).
  const manuales = cobrosManuales(datos, empresa.id, concepto, cuotas.filter((c) => !c.bloqueada))

  /** Recalcula las cuotas sin tocar las que ya tienen pagos. */
  const regenerar = (cambio: Partial<{ total: number; cantidad: number; primera: Periodo; dia: number }>) => {
    const o = { total, cantidad, primera, dia, ...cambio }
    setCuotas(
      o.total > 0 && o.cantidad > 0
        ? distribuirCuotas({
            total: o.total,
            cantidad: o.cantidad,
            primera: o.primera,
            diaVencimiento: o.dia,
            bloqueadas: cuotas.filter((c) => c.numero <= o.cantidad),
          })
        : [],
    )
  }
  const editarCuota = (numero: number, cambio: Partial<CuotaBorrador>) =>
    setCuotas(cuotas.map((c) => (c.numero === numero ? { ...c, ...cambio } : c)))

  const bloqueadas = cuotas.filter((c) => c.bloqueada).length
  const mesFactura = periodoDeFacturacion({ tipo, fecha: servicio?.fecha ?? hoyChile() }, cuotas)
  const anios = [hoy.anio - 1, hoy.anio, hoy.anio + 1, hoy.anio + 2]

  async function guardar() {
    if (!servicio && datos.servicios.some((s) => s.empresa_id === empresa.id && s.tipo === tipo)) {
      if (!confirm(`Esta empresa ya tiene registrado «${tipo}». ¿Registrar otro servicio del mismo tipo?`)) return
    }
    // Cuotas con pagos que se quitan o cambian de monto o de mes: se pide confirmación.
    const afectadas = existentes.filter((a) => {
      if (a.pagado <= 0) return false
      const n = cuotas.find((c) => c.id === a.id)
      return !n || Number(n.monto) !== a.monto || n.anio !== a.anio || n.mes !== a.mes
    })
    if (
      afectadas.length &&
      !confirm(
        `Vas a modificar ${afectadas.length === 1 ? 'una cuota que tiene' : `${afectadas.length} cuotas que tienen`} pagos registrados ` +
          `(${afectadas.map((c) => `cuota ${c.numero}: ${formatoCLP(c.pagado)} pagado`).join(', ')}).\n\n` +
          'Los pagos se conservan y se vuelven a aplicar a los cobros pendientes del cliente, del más antiguo al más nuevo. ' +
          'Si el nuevo monto es menor que lo pagado, la diferencia cubrirá otros cobros.\n\n¿Guardar los cambios?',
      )
    )
      return
    setGuardando(true)
    let avisos: string[] = []
    const ok = await ejecutar(async () => {
      avisos = await guardarServicio(datos, {
        id: servicio?.id,
        empresa,
        tipo,
        fecha: servicio?.fecha ?? hoyChile(),
        estado,
        notas,
        checklist,
        valor_total: total,
        cuotas,
      })
    }, servicio ? 'Servicio actualizado' : 'Servicio registrado: cuotas en la obligación mensual y total en Facturación')
    setGuardando(false)
    if (ok) {
      if (avisos.length) avisar(`⚠ ${avisos.join(' ')}`)
      onCerrar()
    }
  }

  return (
    <Modal
      titulo={`${tipo} · ${empresa.razon_social}`}
      subtitulo={servicio ? `Registrado el ${formatoFecha(servicio.fecha)}` : 'Nuevo servicio'}
      onCerrar={onCerrar}
      ancho="max-w-3xl"
    >
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-azul">Avance</h3>
          <span className="text-xs text-gris">
            Estado: <b className="text-tinta">{ESTADOS_SERVICIO[estadoFinal]}</b>
            {avance.tieneChecklist && ` · ${avance.completadas} de ${avance.aplicables} tareas`}
          </span>
        </div>
        <div className="mt-2">
          <BarraAvance porcentaje={avance.porcentaje} etiqueta={`Avance de ${tipo}`} />
        </div>

        {tareas.length > 0 ? (
          <>
            <ul className="mt-3 divide-y divide-black/5 rounded-lg border border-black/10">
              {tareas.map((t, i) => {
                const e = checklist[t] ?? 'pendiente'
                return (
                  <li key={t} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                    <span className="w-5 text-xs text-gris">{i + 1}.</span>
                    <span className="min-w-0 flex-1">{t}</span>
                    <select
                      aria-label={`Estado de ${t}`}
                      className={`rounded-full border-0 px-3 py-1 text-xs font-medium ${COLOR_TAREA[e]}`}
                      value={e}
                      onChange={(ev) => setChecklist({ ...checklist, [t]: ev.target.value as EstadoTarea })}
                    >
                      {Object.entries(ESTADOS_TAREA).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </li>
                )
              })}
            </ul>
            <p className="mt-1 text-xs text-gris">Las tareas «No corresponde» no cuentan para el avance.</p>
          </>
        ) : (
          <label className={`${etiqueta} mt-3`}>
            Estado del servicio
            <select className={`${campo} mt-1`} value={estado} onChange={(e) => setEstado(e.target.value as EstadoServicio)}>
              {Object.entries(ESTADOS_SERVICIO).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        )}
      </section>

      <section className="mt-6">
        <h3 className="text-sm font-semibold text-azul">Cobro</h3>
        <p className="mt-1 text-xs text-gris">
          El valor total se factura una sola vez. Cada cuota se cobra en la obligación mensual de su mes, como «
          {etiquetaConcepto(concepto)}».
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <label className={etiqueta}>
            Valor total ($)
            <input
              type="number"
              min={0}
              className={`${campo} mt-1`}
              value={total || ''}
              placeholder="0"
              onChange={(e) => {
                const n = Number(e.target.value)
                setTotal(n)
                regenerar({ total: n })
              }}
            />
          </label>
          <label className={etiqueta}>
            Cantidad de cuotas
            <input
              type="number"
              min={1}
              max={36}
              className={`${campo} mt-1`}
              value={cantidad}
              onChange={(e) => {
                const n = Math.max(1, Math.min(36, Number(e.target.value) || 1))
                setCantidad(n)
                regenerar({ cantidad: n })
              }}
            />
          </label>
          <label className={etiqueta}>
            Primera cuota
            <div className="mt-1 flex gap-1">
              <select
                aria-label="Mes de la primera cuota"
                className={campoCorto}
                value={primera.mes}
                onChange={(e) => {
                  const p = { ...primera, mes: Number(e.target.value) }
                  setPrimera(p)
                  regenerar({ primera: p })
                }}
              >
                {MESES.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m.slice(0, 3)}
                  </option>
                ))}
              </select>
              <select
                aria-label="Año de la primera cuota"
                className={campoCorto}
                value={primera.anio}
                onChange={(e) => {
                  const p = { ...primera, anio: Number(e.target.value) }
                  setPrimera(p)
                  regenerar({ primera: p })
                }}
              >
                {anios.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </div>
          </label>
          <label className={etiqueta}>
            Día de vencimiento
            <input
              type="number"
              min={1}
              max={31}
              className={`${campo} mt-1`}
              value={dia}
              onChange={(e) => {
                const n = Math.max(1, Math.min(31, Number(e.target.value) || 1))
                setDia(n)
                regenerar({ dia: n })
              }}
            />
          </label>
        </div>

        {cuotas.length > 0 && (
          <div className="mt-3 overflow-x-auto rounded-lg border border-black/10">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-black/10 text-xs text-gris">
                  <th className="px-3 py-2 text-left font-medium">Cuota</th>
                  <th className="px-3 py-2 text-left font-medium">Mes</th>
                  <th className="px-3 py-2 text-right font-medium">Monto</th>
                  <th className="px-3 py-2 text-left font-medium">Vence</th>
                  <th className="px-3 py-2 text-right font-medium">Pagado</th>
                  <th className="px-3 py-2 text-left font-medium">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {cuotas.map((c) => {
                  const pagado = pagadoDe.get(c.id) ?? 0
                  const estadoCuota = c.monto > 0 && pagado >= c.monto ? 'Pagada' : pagado > 0 ? 'Abono parcial' : 'Pendiente'
                  const color =
                    estadoCuota === 'Pagada' ? 'bg-emerald-100 text-emerald-800' : estadoCuota === 'Abono parcial' ? 'bg-amber-100 text-amber-900' : 'bg-rosado text-azul-oscuro'
                  return (
                    <tr key={c.numero}>
                      <td className="px-3 py-1.5">
                        {c.numero} de {cuotas.length}
                      </td>
                      <td className="whitespace-nowrap px-3 py-1.5">
                        {MESES[c.mes - 1]} {c.anio}
                      </td>
                      <td className="px-3 py-1.5 text-right">
                        <input
                          type="number"
                          min={0}
                          aria-label={`Monto cuota ${c.numero}`}
                          className="w-28 rounded border border-black/15 px-2 py-1 text-right text-sm"
                          value={c.monto}
                          onChange={(e) => editarCuota(c.numero, { monto: Number(e.target.value) })}
                        />
                      </td>
                      <td className="px-3 py-1.5">
                        <input
                          type="date"
                          aria-label={`Vencimiento cuota ${c.numero}`}
                          className="rounded border border-black/15 px-2 py-1 text-xs"
                          value={c.vencimiento ?? ''}
                          onChange={(e) => editarCuota(c.numero, { vencimiento: e.target.value || null })}
                        />
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{formatoCLP(pagado)}</td>
                      <td className="px-3 py-1.5">
                        <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${color}`}>{estadoCuota}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className={`font-semibold ${diferencia === 0 ? 'bg-gris-claro' : 'bg-red-50 text-red-800'}`}>
                  <td className="px-3 py-2" colSpan={2}>
                    {diferencia === 0 ? 'Suma de cuotas' : `Diferencia con el total: ${formatoCLP(diferencia)}`}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatoCLP(suma)}</td>
                  <td colSpan={3} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        {bloqueadas > 0 && (
          <p className="mt-1 text-xs text-gris">Al recalcular, las cuotas con pagos se mantienen y el saldo se reparte en las demás. También puedes editarlas directamente: se pedirá confirmación al guardar.</p>
        )}
        {manuales.length > 0 && (
          <p role="alert" className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
            ⚠ La obligación mensual ya tiene «{etiquetaConcepto(concepto)}» ingresado a mano en{' '}
            {manuales.map((m) => `${MESES[m.mes - 1]} ${m.anio} (${formatoCLP(m.manual)})`).join(', ')}. Las cuotas se
            suman a ese monto: si corresponde a este mismo servicio, quítalo de la obligación para no cobrarlo dos veces.
          </p>
        )}

        <p className="mt-3 text-xs text-gris">
          {item
            ? `Facturación mensual: ${MESES[item.mes - 1]} ${item.anio} · ${formatoCLP(item.monto)} · ${
                estaFacturado(item) ? `Factura N.º ${item.numero_factura || item.factura_reemplazo}` : item.estado.toLowerCase()
              }`
            : `Al guardar se crea un único registro en Facturación mensual → Otros servicios por el valor total${
                tipo === FACTURA_EN_ULTIMA_CUOTA && cuotas.length
                  ? `, en ${MESES[mesFactura.mes - 1]} ${mesFactura.anio} (mes de la última cuota)`
                  : ''
              }.`}
        </p>
      </section>

      <section className="mt-6">
        <label className={etiqueta}>
          Observaciones
          <textarea className={`${campo} mt-1`} rows={3} value={notas} onChange={(e) => setNotas(e.target.value)} />
        </label>
      </section>

      <div className="mt-5 flex flex-wrap justify-between gap-2">
        {servicio ? (
          <button
            type="button"
            className={botonPeligro}
            onClick={async () => {
              const i = impactoEliminarServicio(datos, servicio.id)
              const texto = [
                `¿Eliminar definitivamente «${tipo}» de ${empresa.razon_social}?`,
                '',
                'Se borrarán:',
                `• ${i.cuotas} cuota${i.cuotas === 1 ? '' : 's'} y su cobro en la obligación mensual`,
                '• Su registro en Facturación mensual',
                i.pagado > 0 ? `• Los pagos o abonos registrados para este servicio (${formatoCLP(i.pagado)})` : '',
                '',
                i.pagoTodo > 0
                  ? `${formatoCLP(i.pagoTodo)} de este servicio se pagaron con «Pago todo»: ese dinero se conserva y se aplicará a otros cobros pendientes del cliente.`
                  : '',
                'Los demás servicios y obligaciones del cliente no cambian. Esta acción no se puede deshacer.',
                '',
                i.factura
                  ? `⚠ La factura N.º ${i.factura} ya está registrada: eliminar el registro interno NO anula la factura emitida ante el SII.`
                  : '⚠ Eliminar el registro interno no anula una factura ya emitida ante el SII.',
              ]
                .filter((l, n, a) => l || a[n - 1])
                .join('\n')
              if (!confirm(texto)) return
              if (await ejecutar(() => eliminarServicio(datos, servicio.id), 'Servicio eliminado')) onCerrar()
            }}
          >
            Eliminar servicio
          </button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <button type="button" className={boton} onClick={onCerrar}>
            Cancelar
          </button>
          <button type="button" className={botonPrimario} disabled={guardando || (cuotas.length > 0 && diferencia !== 0)} onClick={guardar}>
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
