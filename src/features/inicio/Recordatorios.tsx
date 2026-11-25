import { useState } from 'react'
import { Modal, boton, botonPeligro, botonPrimario, campo, etiqueta } from '../../components/ui'
import type { Ejecutar } from '../../datos/useDatos'
import { formatoFecha } from '../../lib/formato'
import type { Datos } from '../../types/datos'
import { hoyChile } from '../obligaciones/calculos'
import { eliminarRecordatorio, guardarRecordatorio, marcarRecordatorio } from './acciones'
import type { RecordatorioConEmpresa } from './calculos'

const COLOR: Record<string, string> = {
  vencido: 'text-red-700',
  hoy: 'text-amber-700',
  pronto: 'text-azul',
  vigente: 'text-gris',
}

export function cuando(dias: number): string {
  if (dias < 0) return `Atrasado ${-dias} día${dias === -1 ? '' : 's'}`
  if (dias === 0) return 'Hoy'
  if (dias === 1) return 'Mañana'
  return `En ${dias} días`
}

interface Props {
  datos: Datos
  lista: RecordatorioConEmpresa[]
  ejecutar: Ejecutar
}

export function Recordatorios({ datos, lista, ejecutar }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [f, setF] = useState({ texto: '', fecha: hoyChile(), empresa_id: '' })

  return (
    <>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-azul">Recordatorios</h2>
        <button type="button" className={boton} onClick={() => setAbierto(true)}>
          + Agregar
        </button>
      </div>
      <ul className="divide-y divide-black/5 text-sm">
        {lista.map((r) => (
          <li key={r.id} className="flex items-start gap-2 py-2">
            <input
              type="checkbox"
              className="mt-1"
              aria-label={`Marcar como hecho: ${r.texto}`}
              checked={r.hecho}
              onChange={(e) => ejecutar(() => marcarRecordatorio(datos, r.id, e.target.checked), 'Recordatorio actualizado')}
            />
            <div className="min-w-0 flex-1">
              <p>{r.texto}</p>
              <p className="text-xs text-gris">
                <span className={COLOR[r.estado]}>{cuando(r.dias)}</span> · {formatoFecha(r.fecha)}
                {r.empresa && ` · ${r.empresa.razon_social}`}
              </p>
            </div>
            <button
              type="button"
              className="text-xs text-gris underline"
              onClick={() => confirm('¿Eliminar este recordatorio?') && ejecutar(() => eliminarRecordatorio(r.id), 'Recordatorio eliminado')}
            >
              Eliminar
            </button>
          </li>
        ))}
        {lista.length === 0 && <li className="py-3 text-gris">No hay recordatorios pendientes.</li>}
      </ul>

      {abierto && (
        <Modal titulo="Nuevo recordatorio" onCerrar={() => setAbierto(false)}>
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault()
              const ok = await ejecutar(() => guardarRecordatorio({ ...f, empresa_id: f.empresa_id || null }), 'Recordatorio agregado')
              if (ok) {
                setF({ texto: '', fecha: hoyChile(), empresa_id: '' })
                setAbierto(false)
              }
            }}
          >
            <label className={etiqueta}>
              Texto
              <input className={`${campo} mt-1`} required value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })} />
            </label>
            <label className={etiqueta}>
              Fecha
              <input type="date" className={`${campo} mt-1`} required value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} />
            </label>
            <label className={etiqueta}>
              Empresa (opcional)
              <select className={`${campo} mt-1`} value={f.empresa_id} onChange={(e) => setF({ ...f, empresa_id: e.target.value })}>
                <option value="">Sin empresa</option>
                {datos.empresas
                  .filter((e) => e.activa)
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.razon_social}
                    </option>
                  ))}
              </select>
            </label>
            <div className="flex gap-2">
              <button type="submit" className={botonPrimario}>
                Guardar
              </button>
              <button type="button" className={botonPeligro} onClick={() => setAbierto(false)}>
                Cancelar
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
