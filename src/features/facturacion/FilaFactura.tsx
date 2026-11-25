import { useRef, useState, type FocusEvent } from 'react'
import { botonPeligro } from '../../components/ui'
import { formatoRut } from '../../lib/formato'
import { ESTADOS_FACTURA, type Empresa, type FacturacionItem } from '../../types/datos'

interface Props {
  item: FacturacionItem
  empresas: Empresa[]
  onGuardar: (borrador: FacturacionItem) => void
  onEliminar: (item: FacturacionItem) => void
}

const celda = 'px-2 py-2 align-top'
const entrada = 'w-full rounded border border-black/15 bg-white px-2 py-1.5 text-sm focus:border-azul focus:outline-none'

/** Fila editable con guardado automático al salir de ella. */
export function FilaFactura({ item, empresas, onGuardar, onEliminar }: Props) {
  const [d, setD] = useState(item)
  const guardado = useRef(JSON.stringify(item))
  const esOtro = item.tipo === 'otro'
  const anulada = d.estado === 'ANULADA / NC'
  const cambiar = (cambio: Partial<FacturacionItem>) => setD((previo) => ({ ...previo, ...cambio }))

  const alSalir = (e: FocusEvent<HTMLTableRowElement>) => {
    if (e.currentTarget.contains(e.relatedTarget)) return
    // Conserva el id asignado al guardar por primera vez.
    const borrador = { ...d, id: item.id || d.id, creado_en: item.creado_en || d.creado_en }
    const texto = JSON.stringify(borrador)
    if (texto === guardado.current) return
    guardado.current = texto
    onGuardar(borrador)
  }

  return (
    <tr onBlur={alSalir} className={anulada ? 'bg-red-50 text-tinta/60' : ''}>
      <td className={`${celda} min-w-48`}>
        {esOtro ? (
          <>
            <select
              aria-label="Empresa"
              className={entrada}
              value={d.empresa_id ?? ''}
              onChange={(e) => {
                const empresa = empresas.find((x) => x.id === e.target.value)
                cambiar({ empresa_id: empresa?.id ?? null, nombre: empresa?.razon_social ?? d.nombre, rut: empresa?.rut ?? d.rut })
              }}
            >
              <option value="">Empresa o manual…</option>
              {empresas.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.razon_social}
                </option>
              ))}
            </select>
            <input aria-label="Nombre" placeholder="Nombre" className={`${entrada} mt-1`} value={d.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} />
          </>
        ) : (
          <b>{d.nombre}</b>
        )}
      </td>
      <td className={`${celda} whitespace-nowrap`}>
        {esOtro ? (
          <input aria-label="RUT" className={`${entrada} min-w-28`} value={d.rut} onChange={(e) => cambiar({ rut: e.target.value })} />
        ) : d.rut ? (
          formatoRut(d.rut)
        ) : (
          '—'
        )}
      </td>
      <td className={celda}>
        <input
          type="number"
          min={0}
          aria-label={`Monto ${d.nombre}`}
          title="Editable solo para este período"
          placeholder="Sin monto"
          className={`${entrada} min-w-28 text-right`}
          value={d.monto || ''}
          onChange={(e) => cambiar({ monto: Number(e.target.value), monto_editado: true })}
        />
      </td>
      <td className={celda}>
        <input
          aria-label="Glosa"
          className={`${entrada} min-w-44 ${esOtro ? '' : 'bg-gris-claro'}`}
          readOnly={!esOtro}
          placeholder={esOtro ? 'Ej. FORMALIZACIÓN' : ''}
          value={d.glosa}
          onChange={(e) => cambiar({ glosa: e.target.value })}
        />
      </td>
      <td className={celda}>
        <input aria-label={`N.º de factura ${d.nombre}`} className={`${entrada} min-w-20`} value={d.numero_factura} onChange={(e) => cambiar({ numero_factura: e.target.value })} />
      </td>
      <td className={celda}>
        <input type="date" aria-label="Fecha de factura" className={entrada} value={d.fecha_factura ?? ''} onChange={(e) => cambiar({ fecha_factura: e.target.value || null })} />
      </td>
      <td className={celda}>
        <select aria-label={`Estado ${d.nombre}`} className={`${entrada} min-w-32`} value={d.estado} onChange={(e) => cambiar({ estado: e.target.value })}>
          {ESTADOS_FACTURA.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {anulada && (
          <div className="mt-1 space-y-1">
            <input aria-label="Factura anulada" placeholder="Factura anulada" className={entrada} value={d.factura_anulada} onChange={(e) => cambiar({ factura_anulada: e.target.value })} />
            <input aria-label="N.º de nota de crédito" placeholder="N.º nota de crédito" className={entrada} value={d.numero_nota_credito} onChange={(e) => cambiar({ numero_nota_credito: e.target.value })} />
            <input aria-label="Nueva factura" placeholder="Nueva factura" className={entrada} value={d.factura_reemplazo} onChange={(e) => cambiar({ factura_reemplazo: e.target.value })} />
          </div>
        )}
      </td>
      <td className={celda}>
        <textarea aria-label="Observación" placeholder="Observación" rows={1} className={`${entrada} min-w-36`} value={d.notas} onChange={(e) => cambiar({ notas: e.target.value })} />
      </td>
      <td className={`${celda} text-right`}>
        {esOtro && (
          <button type="button" className={botonPeligro} onClick={() => confirm('¿Eliminar este servicio adicional?') && onEliminar(item)}>
            Eliminar
          </button>
        )}
      </td>
    </tr>
  )
}
