import { useState } from 'react'
import { Campo, Modal, botonPrimario, campo } from '../../components/ui'
import { formatoRut } from '../../lib/formato'
import { REGIMENES, SITUACIONES_IVA, TASA_PPM_INICIAL, type Empresa, type Regimen, type SituacionIva } from '../../types/datos'
import type { EmpresaBorrador } from './acciones'
import { MAQUINAS, hoyChile } from './calculos'

const NUEVA: EmpresaBorrador = {
  rut: '',
  razon_social: '',
  regimen: 'otro',
  iva: 'afecta',
  honorario_mensual: 0,
  tasa_ppm: TASA_PPM_INICIAL,
  activa: true,
  // Una empresa nueva parte este mes; se puede cambiar en la ficha.
  fecha_ingreso: `${hoyChile().slice(0, 7)}-01`,
  telefono: '',
  contacto: '',
  correo: '',
  comuna: '',
  maquina_pago: '',
  notas: '',
}

interface Props {
  empresa: Empresa | null
  onGuardar: (b: EmpresaBorrador) => Promise<boolean>
  onCerrar: () => void
}

export function EmpresaForm({ empresa, onGuardar, onCerrar }: Props) {
  const [f, setF] = useState<EmpresaBorrador>(empresa ? { ...empresa, rut: formatoRut(empresa.rut) } : NUEVA)
  const [guardando, setGuardando] = useState(false)
  const texto = (k: keyof EmpresaBorrador, tipo = 'text') => (
    <input
      type={tipo}
      className={campo}
      value={(f[k] as string | number | null) ?? ''}
      onChange={(e) => setF({ ...f, [k]: tipo === 'number' ? Number(e.target.value) : e.target.value })}
    />
  )

  return (
    <Modal titulo={empresa ? 'Editar empresa' : 'Agregar empresa'} onCerrar={onCerrar} ancho="max-w-2xl">
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault()
          setGuardando(true)
          const ok = await onGuardar({ ...f, fecha_ingreso: f.fecha_ingreso || null })
          setGuardando(false)
          if (ok) onCerrar()
        }}
      >
        <div className="sm:col-span-2">
          <Campo titulo="Razón social">{texto('razon_social')}</Campo>
        </div>
        <Campo titulo="RUT">{texto('rut')}</Campo>
        <Campo titulo="Honorario mensual ($)">{texto('honorario_mensual', 'number')}</Campo>
        <Campo titulo="Inicio de servicios (mes y año)">
          <input
            type="month"
            aria-label="Inicio de servicios"
            className={campo}
            value={f.fecha_ingreso?.slice(0, 7) ?? ''}
            onChange={(e) => setF({ ...f, fecha_ingreso: e.target.value ? `${e.target.value}-01` : null })}
          />
          <span className="mt-1 block text-xs text-gris">Los honorarios automáticos se generan desde este mes.</span>
        </Campo>
        <Campo titulo="Régimen tributario">
          <select className={campo} value={f.regimen} onChange={(e) => setF({ ...f, regimen: e.target.value as Regimen })}>
            {Object.entries(REGIMENES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Campo>
        <Campo titulo="Situación frente al IVA">
          <select className={campo} value={f.iva} onChange={(e) => setF({ ...f, iva: e.target.value as SituacionIva })}>
            {Object.entries(SITUACIONES_IVA).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Campo>
        <Campo titulo="Tasa PPM (%)">
          <input
            type="number"
            step="0.001"
            min={0}
            className={campo}
            value={f.tasa_ppm}
            onChange={(e) => setF({ ...f, tasa_ppm: Number(e.target.value) })}
          />
        </Campo>
        <Campo titulo="Teléfono WhatsApp">{texto('telefono', 'tel')}</Campo>
        <Campo titulo="Máquina de pago">
          <select className={campo} value={f.maquina_pago} onChange={(e) => setF({ ...f, maquina_pago: e.target.value })}>
            <option value="">Sin registrar</option>
            {MAQUINAS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </Campo>
        <button type="submit" disabled={guardando} className={`${botonPrimario} sm:col-span-2`}>
          {guardando ? 'Guardando…' : 'Guardar empresa'}
        </button>
      </form>
    </Modal>
  )
}
