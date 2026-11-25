import { useState } from 'react'
import { botonPrimario, campo } from '../../components/ui'
import type { PagoBorrador } from './acciones'
import { CONCEPTOS, PAGO_TODO, etiquetaConcepto, hoyChile } from './calculos'

interface Props {
  inicial?: PagoBorrador
  textoBoton: string
  onGuardar: (b: PagoBorrador) => Promise<boolean>
}

/** Formulario de pago o abono; sirve para registrar y para corregir. */
export function EditorPago({ inicial, textoBoton, onGuardar }: Props) {
  const vacio: PagoBorrador = { monto: 0, fecha: hoyChile(), glosa: '', concepto_destino: PAGO_TODO }
  const [p, setP] = useState<PagoBorrador>(inicial ?? vacio)

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <input
          type="number"
          inputMode="numeric"
          min={0}
          aria-label="Monto recibido"
          placeholder="Monto recibido"
          className={campo}
          value={p.monto || ''}
          onChange={(e) => setP({ ...p, monto: Number(e.target.value) })}
        />
        <input
          type="date"
          aria-label="Fecha del pago"
          className={campo}
          value={p.fecha}
          onChange={(e) => setP({ ...p, fecha: e.target.value })}
        />
      </div>
      <input
        aria-label="Glosa del pago"
        placeholder="Glosa del pago"
        className={campo}
        value={p.glosa}
        onChange={(e) => setP({ ...p, glosa: e.target.value })}
      />
      <select
        aria-label="Concepto al que se aplica"
        className={campo}
        value={p.concepto_destino}
        onChange={(e) => setP({ ...p, concepto_destino: e.target.value })}
      >
        <option value={PAGO_TODO}>Pago todo</option>
        {CONCEPTOS.map((c) => (
          <option key={c} value={c}>
            {etiquetaConcepto(c)}
          </option>
        ))}
      </select>
      <p className="text-xs text-gris">
        «Pago todo» salda desde la deuda más antigua. Si eliges un concepto, se saldan primero las deudas más
        antiguas solo de ese concepto.
      </p>
      <button
        type="button"
        className={`${botonPrimario} w-full`}
        onClick={async () => {
          if ((await onGuardar(p)) && !inicial) setP({ ...vacio, fecha: p.fecha })
        }}
      >
        {textoBoton}
      </button>
    </div>
  )
}
