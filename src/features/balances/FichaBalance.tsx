import { useState } from 'react'
import { Modal, botonPrimario } from '../../components/ui'
import type { Ejecutar } from '../../datos/useDatos'
import type { Balance, Empresa } from '../../types/datos'
import { guardarChecklist } from './acciones'
import { CONCEPTOS_BALANCE, respondidas } from './calculos'

interface Props {
  empresa: Empresa
  balance: Balance
  ejecutar: Ejecutar
  onCerrar: () => void
}

/** Checklist anual de una empresa: Sí, No o Sin revisar en cada concepto. */
export function FichaBalance({ empresa, balance, ejecutar, onCerrar }: Props) {
  const anio = balance.anio_tributario
  const [checklist, setChecklist] = useState(balance.checklist)
  const [sucio, setSucio] = useState(false)
  const cerrar = () => {
    if (!sucio || confirm('Tienes cambios sin guardar. ¿Cerrar el checklist y descartarlos?')) onCerrar()
  }

  return (
    <Modal titulo={`Checklist · ${empresa.razon_social}`} subtitulo={`AT ${anio} · Ejercicio comercial ${anio - 1}`} onCerrar={cerrar} ancho="max-w-2xl">
      <p className="text-sm">¿La empresa tiene estos conceptos en el ejercicio {anio - 1}?</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {CONCEPTOS_BALANCE.map(([k, nombre]) => (
          <fieldset key={k} className={`rounded-lg border p-3 ${checklist[k] === 'SI' ? 'border-rosado bg-rosado/40' : 'border-black/10'}`}>
            <legend className="px-1 text-sm font-medium">{nombre}</legend>
            <div className="flex items-center gap-4 text-sm">
              {(['SI', 'NO'] as const).map((valor) => (
                <label key={valor} className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name={`check-${k}`}
                    checked={checklist[k] === valor}
                    onChange={() => {
                      setChecklist({ ...checklist, [k]: valor })
                      setSucio(true)
                    }}
                  />
                  {valor === 'SI' ? 'Sí' : 'No'}
                </label>
              ))}
              {!checklist[k] && <span className="text-xs text-gris">Sin revisar</span>}
            </div>
          </fieldset>
        ))}
      </div>
      <button
        type="button"
        className={`${botonPrimario} mt-4 w-full`}
        disabled={!respondidas(checklist)}
        onClick={async () => (await ejecutar(() => guardarChecklist(empresa.id, anio, checklist))) && onCerrar()}
      >
        Guardar checklist
      </button>
    </Modal>
  )
}
