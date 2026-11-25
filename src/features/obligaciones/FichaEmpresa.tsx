import { useState } from 'react'
import { BarraAvance, Modal, boton, botonPeligro, botonPrimario, campo } from '../../components/ui'
import type { Ejecutar } from '../../datos/useDatos'
import { formatoCLP, formatoFecha, formatoRut } from '../../lib/formato'
import { ESTADOS_SERVICIO, REGIMENES, SITUACIONES_IVA, type Datos, type Empresa, type Pago } from '../../types/datos'
import {
  archivarEmpresa,
  editarPago,
  eliminarConvenio,
  eliminarPago,
  guardarConvenio,
  registrarPago,
} from './acciones'
import {
  MESES,
  TIPOS_SERVICIO,
  cuotaDeConvenio,
  etiquetaConcepto,
  indicePeriodo,
  lineasDeDeuda,
  sumarPorConcepto,
  type Linea,
  type Periodo,
} from './calculos'
import { EditorPago } from './EditorPago'
import { SeccionMes } from './SeccionMes'
import { avanceServicio, estadoDeServicio } from './servicios'

interface Props {
  empresa: Empresa
  periodo: Periodo
  actual: Periodo
  datos: Datos
  lineas: Linea[]
  version: number
  ejecutar: Ejecutar
  avisar: (texto: string) => void
  onCerrar: () => void
  onEditar: () => void
  onReporte: () => void
  /** Abre la ficha de un servicio existente, o una nueva del tipo indicado. */
  onAbrirServicio: (servicioId: string | null, tipo: string) => void
}

const titulo = 'mb-2 mt-6 text-sm font-semibold text-azul'

export function FichaEmpresa(p: Props) {
  const { empresa, periodo, actual, datos, lineas, ejecutar } = p
  const deuda = lineasDeDeuda(lineas, actual)
  const totalDeuda = deuda.reduce((s, l) => s + l.saldo, 0)
  const pagos = datos.pagos
    .filter((x) => x.empresa_id === empresa.id)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado_en.localeCompare(a.creado_en))
  const convenios = datos.convenios.filter((c) => c.empresa_id === empresa.id)
  const servicios = datos.servicios.filter((s) => s.empresa_id === empresa.id)

  const [pagoEnEdicion, setPagoEnEdicion] = useState<Pago | null>(null)
  const [convenio, setConvenio] = useState({ descripcion: '', cuota: 0, cuotas_total: 0 })
  const [tipoServicio, setTipoServicio] = useState(TIPOS_SERVICIO[0])

  return (
    <aside className="fixed inset-y-0 right-0 z-30 flex w-full max-w-xl flex-col bg-white shadow-2xl">
      <header className="flex items-start justify-between gap-3 bg-azul p-4 text-white">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold">{empresa.razon_social}</h2>
          <p className="text-sm text-rosado">
            {empresa.rut ? formatoRut(empresa.rut) : 'Sin RUT'} · {REGIMENES[empresa.regimen].split(' — ')[0]} · IVA{' '}
            {SITUACIONES_IVA[empresa.iva].toLowerCase()}
          </p>
          <p className="text-xs text-white/70">
            Máquina de pago: {empresa.maquina_pago || 'No registrada'}
            {!empresa.activa && ' · ARCHIVADA'}
          </p>
        </div>
        <button type="button" onClick={p.onCerrar} aria-label="Cerrar ficha" className="rounded-lg px-3 py-1 text-xl hover:bg-white/10">
          ✕
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="flex flex-wrap gap-2">
          <button type="button" className={botonPrimario} onClick={p.onReporte}>
            Reporte anual
          </button>
          <button type="button" className={boton} onClick={p.onEditar}>
            Editar empresa
          </button>
          <button
            type="button"
            className={empresa.activa ? botonPeligro : boton}
            onClick={() => {
              if (
                !empresa.activa ||
                confirm(`¿Archivar a ${empresa.razon_social}?\n\nDeja de aparecer en los listados, pero conserva todo su historial y se puede reactivar.`)
              )
                ejecutar(() => archivarEmpresa(empresa, !empresa.activa), empresa.activa ? 'Empresa archivada' : 'Empresa reactivada')
            }}
          >
            {empresa.activa ? 'Archivar' : 'Reactivar'}
          </button>
        </div>

        <SeccionMes
          key={`${empresa.id}-${periodo.anio}-${periodo.mes}-${p.version}`}
          empresa={empresa}
          periodo={periodo}
          datos={datos}
          deuda={deuda}
          ejecutar={ejecutar}
          avisar={p.avisar}
        />

        <h3 className={titulo}>Registrar pago o abono</h3>
        <EditorPago textoBoton="Guardar pago o abono" onGuardar={(b) => ejecutar(() => registrarPago(empresa.id, periodo, b))} />

        <h3 className={titulo}>Deuda acumulada por concepto</h3>
        <div className="divide-y divide-black/5 rounded-lg bg-gris-claro px-3 text-sm">
          {sumarPorConcepto(deuda).map(([nombre, valor]) => (
            <div key={nombre} className="flex justify-between py-2">
              <span>{etiquetaConcepto(nombre)}</span>
              <b>{formatoCLP(valor)}</b>
            </div>
          ))}
          <div className="flex justify-between py-2 font-semibold text-azul">
            <span>TOTAL</span>
            <span>{formatoCLP(totalDeuda)}</span>
          </div>
        </div>

        <h3 className={titulo}>Convenios</h3>
        {convenios.map((c) => {
          const numero = cuotaDeConvenio(c, periodo)
          const fin = indicePeriodo({ anio: c.anio_inicio, mes: c.mes_inicio }) + c.cuotas_total - 1
          const terminado = c.finalizado || indicePeriodo(periodo) > fin
          return (
            <div key={c.id} className="mb-2 flex flex-wrap items-center gap-2 rounded-lg bg-gris-claro px-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <b>{c.descripcion}</b> · {formatoCLP(c.cuota)} × {c.cuotas_total}
                <p className="text-xs text-gris">
                  Desde {MESES[c.mes_inicio - 1]} {c.anio_inicio} ·{' '}
                  {terminado ? 'Finalizado' : numero ? `Cuota ${numero} de ${c.cuotas_total} en este período` : 'Aún no comienza'}
                </p>
              </div>
              {!c.finalizado && (
                <button type="button" className={boton} onClick={() => ejecutar(() => guardarConvenio({ ...c, finalizado: true }), 'Convenio finalizado')}>
                  Finalizar
                </button>
              )}
              <button
                type="button"
                className={botonPeligro}
                onClick={() => confirm('¿Eliminar este convenio? Los cargos ya guardados no cambian.') && ejecutar(() => eliminarConvenio(c.id), 'Convenio eliminado')}
              >
                Eliminar
              </button>
            </div>
          )
        })}
        <div className="grid grid-cols-[1fr_6.5rem_5rem] gap-2">
          <input aria-label="Descripción del convenio" placeholder="Descripción" className={campo} value={convenio.descripcion} onChange={(e) => setConvenio({ ...convenio, descripcion: e.target.value })} />
          <input type="number" min={0} aria-label="Cuota fija" placeholder="Cuota" className={campo} value={convenio.cuota || ''} onChange={(e) => setConvenio({ ...convenio, cuota: Number(e.target.value) })} />
          <input type="number" min={0} aria-label="Número de cuotas" placeholder="N.º" className={campo} value={convenio.cuotas_total || ''} onChange={(e) => setConvenio({ ...convenio, cuotas_total: Number(e.target.value) })} />
        </div>
        <button
          type="button"
          className={`${boton} mt-2 w-full`}
          onClick={async () => {
            const ok = await ejecutar(
              () => guardarConvenio({ ...convenio, empresa_id: empresa.id, anio_inicio: periodo.anio, mes_inicio: periodo.mes, finalizado: false }),
              'Convenio agregado',
            )
            if (ok) setConvenio({ descripcion: '', cuota: 0, cuotas_total: 0 })
          }}
        >
          + Agregar convenio desde {MESES[periodo.mes - 1]} {periodo.anio}
        </button>
        <p className="mt-1 text-xs text-gris">
          La cuota es fija y se propone cada mes mientras dure el convenio. Las cuotas impagas no se suman a la siguiente.
        </p>

        <h3 className={titulo}>Servicios</h3>
        {servicios.map((s) => {
          const avance = avanceServicio(s)
          return (
            <div key={s.id} className="mb-2 rounded-lg bg-gris-claro px-3 py-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-0 flex-1">
                  <b>{s.tipo}</b>
                  <p className="text-xs text-gris">
                    {ESTADOS_SERVICIO[estadoDeServicio(s)]} · {s.valor_total ? formatoCLP(s.valor_total) : 'sin valor'} · registrado el{' '}
                    {formatoFecha(s.fecha)}
                  </p>
                </div>
                <button type="button" className={boton} onClick={() => p.onAbrirServicio(s.id, s.tipo)}>
                  Ver ficha
                </button>
              </div>
              <div className="mt-1">
                <BarraAvance porcentaje={avance.porcentaje} etiqueta={`Avance de ${s.tipo}`} />
              </div>
            </div>
          )
        })}
        <div className="flex gap-2">
          <select aria-label="Tipo de servicio" className={campo} value={tipoServicio} onChange={(e) => setTipoServicio(e.target.value)}>
            {TIPOS_SERVICIO.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <button type="button" className={`${boton} whitespace-nowrap`} onClick={() => p.onAbrirServicio(null, tipoServicio)}>
            + Registrar
          </button>
        </div>
        <p className="mt-1 text-xs text-gris">
          Cada servicio tiene su ficha con checklist y cuotas. El total se factura una vez y las cuotas pasan a la
          obligación mensual.
        </p>

        <h3 className={titulo}>Historial de pagos y abonos</h3>
        {pagos.length === 0 && <p className="text-sm text-gris">Sin pagos registrados.</p>}
        {pagos.map((x) => (
          <div key={x.id} className="mb-2 flex flex-wrap items-center gap-2 rounded-lg bg-gris-claro px-3 py-2 text-sm">
            <div className="min-w-0 flex-1">
              <b>{formatoCLP(x.monto)}</b> · {formatoFecha(x.fecha)}
              <p className="text-xs text-gris">
                {x.glosa || 'Sin glosa'} · {x.concepto_destino === 'PAGO TODO' ? 'Pago todo' : etiquetaConcepto(x.concepto_destino)}
              </p>
            </div>
            <button type="button" className={boton} onClick={() => setPagoEnEdicion(x)}>
              Editar
            </button>
            <button type="button" className={botonPeligro} onClick={() => confirm('¿Eliminar este pago o abono?') && ejecutar(() => eliminarPago(x.id), 'Pago eliminado')}>
              Eliminar
            </button>
          </div>
        ))}
      </div>

      {pagoEnEdicion && (
        <Modal titulo="Editar pago o abono" subtitulo={empresa.razon_social} onCerrar={() => setPagoEnEdicion(null)}>
          <EditorPago
            inicial={pagoEnEdicion}
            textoBoton="Guardar cambios"
            onGuardar={async (b) => {
              const ok = await ejecutar(() => editarPago(pagoEnEdicion, b))
              if (ok) setPagoEnEdicion(null)
              return ok
            }}
          />
        </Modal>
      )}
    </aside>
  )
}
