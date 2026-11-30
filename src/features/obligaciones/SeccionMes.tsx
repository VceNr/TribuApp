import { useMemo, useState } from 'react'
import { boton, botonPrimario, campo, etiqueta } from '../../components/ui'
import type { Ejecutar } from '../../datos/useDatos'
import { formatoCLP } from '../../lib/formato'
import { ESTADOS_OBLIGACION, type Datos, type Empresa, type EstadoObligacion } from '../../types/datos'
import { guardarMes, type ConceptoBorrador } from './acciones'
import {
  CONCEPTOS,
  MESES,
  antesDelInicio,
  conceptoDeServicio,
  inicioServicios,
  cuotaDeConvenio,
  etiquetaConcepto,
  vencimientoSugerido,
  type Linea,
  type Periodo,
} from './calculos'
import { copiarImagen, imagenDeuda } from './imagenes'
import { enlaceWhatsApp, mensajeMensual, mensajePendientes } from './mensajes'

interface Props {
  empresa: Empresa
  periodo: Periodo
  datos: Datos
  /** Cobros pendientes acumulados de la empresa. */
  deuda: Linea[]
  ejecutar: Ejecutar
  avisar: (texto: string) => void
}

/** Obligación del mes (montos, vencimientos, estado) y mensaje al cliente. */
export function SeccionMes({ empresa, periodo, datos, deuda, ejecutar, avisar }: Props) {
  const ob = datos.obligaciones.find(
    (o) => o.empresa_id === empresa.id && o.anio === periodo.anio && o.mes === periodo.mes,
  )
  const cuotas = datos.convenios
    .filter((c) => c.empresa_id === empresa.id)
    .map((c) => ({ convenio: c, numero: cuotaDeConvenio(c, periodo) }))
    .filter((c) => c.numero !== null)

  // Honorarios parte con la tarifa de la empresa si el mes no tiene monto guardado, solo
  // desde el inicio de servicios. Un monto guardado, incluso $0, se respeta.
  // El convenio parte con su cuota fija; nunca suma cuotas impagas de meses anteriores.
  const previoAlInicio = antesDelInicio(empresa, periodo)
  const inicial = useMemo<ConceptoBorrador[]>(() => {
    const guardados = new Map(datos.cargos.filter((c) => c.obligacion_id === ob?.id).map((c) => [c.concepto, c]))
    const sugerido: Record<string, number> = {
      HONORARIOS: previoAlInicio ? 0 : empresa.honorario_mensual,
      CONVENIO: cuotas.reduce((s, c) => s + c.convenio.cuota, 0),
    }
    return CONCEPTOS.map((concepto) => {
      const g = guardados.get(concepto)
      const monto = g ? g.monto : sugerido[concepto] || 0
      return {
        concepto,
        monto,
        // Fecha guardada (manual o de cuota) se respeta; sin fecha y con monto, se propone la predeterminada.
        vencimiento: g?.vencimiento || (monto > 0 ? vencimientoSugerido(concepto, periodo) : null),
        detalle: g?.detalle ?? '',
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- el formulario se reinicia con `key` desde la ficha
  }, [])

  const [conceptos, setConceptos] = useState(inicial)
  const [estado, setEstado] = useState<EstadoObligacion>(ob?.estado ?? 'no_enviado')
  const [postergar, setPostergar] = useState(false)
  const [postergarHasta, setPostergarHasta] = useState('')
  const [tipoMensaje, setTipoMensaje] = useState<'mensual' | 'pendientes'>('mensual')

  const cambiar = (i: number, cambio: Partial<ConceptoBorrador>) =>
    setConceptos(conceptos.map((c, j) => (j === i ? { ...c, ...cambio } : c)))
  const total = conceptos.reduce((s, c) => s + (c.monto || 0), 0)
  // Cuotas de servicios que caen en este mes, por concepto.
  const cuotasServicio = datos.servicio_cuotas
    .filter((c) => c.anio === periodo.anio && c.mes === periodo.mes)
    .map((c) => ({ cuota: c, servicio: datos.servicios.find((s) => s.id === c.servicio_id) }))
    .filter((x) => x.servicio?.empresa_id === empresa.id)
  const totalCuotas = (servicioId: string) => datos.servicio_cuotas.filter((c) => c.servicio_id === servicioId).length
  const notaDe = (concepto: string) =>
    datos.cargos.find((c) => c.obligacion_id === ob?.id && c.concepto === concepto)?.nota

  const mensaje = tipoMensaje === 'mensual' ? mensajeMensual(periodo, conceptos) : mensajePendientes(deuda)

  return (
    <>
      <h3 className="mb-2 mt-5 text-sm font-semibold text-azul">
        Obligación mensual · {MESES[periodo.mes - 1]} {periodo.anio}
      </h3>
      <div className="space-y-2">
        {conceptos.map((c, i) => (
          <div key={c.concepto} className="rounded-lg bg-gris-claro px-3 py-2">
            <div className="flex items-center gap-3">
              <span className="flex-1 text-sm">{etiquetaConcepto(c.concepto)}</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                aria-label={`Monto ${etiquetaConcepto(c.concepto)}`}
                className={`${campo} max-w-36 text-right`}
                value={c.monto || ''}
                placeholder="0"
                onChange={(e) => {
                  const monto = Number(e.target.value)
                  // Al ingresar un monto, se carga la fecha predeterminada si aún no hay una.
                  cambiar(i, { monto, vencimiento: monto > 0 ? c.vencimiento || vencimientoSugerido(c.concepto, periodo) : c.vencimiento })
                }}
              />
            </div>
            {c.concepto === 'HONORARIOS' && previoAlInicio && (
              <p className="mt-1 text-xs text-gris">
                Antes del inicio de servicios ({MESES[inicioServicios(empresa)!.mes - 1]} {inicioServicios(empresa)!.anio}): sin honorario automático.
              </p>
            )}
            {c.concepto === 'CONVENIO' &&
              cuotas.map(({ convenio, numero }) => (
                <p key={convenio.id} className="mt-1 text-xs text-gris">
                  {convenio.descripcion}: cuota {numero} de {convenio.cuotas_total}
                </p>
              ))}
            {cuotasServicio
              .filter((x) => x.servicio && conceptoDeServicio(x.servicio.tipo) === c.concepto)
              .map(({ cuota, servicio }) => (
                <p key={cuota.id} className="mt-1 text-xs text-gris">
                  Incluye {servicio!.tipo}: cuota {cuota.numero} de {totalCuotas(servicio!.id)} · {formatoCLP(cuota.monto)}
                </p>
              ))}
            {c.concepto === 'COBRANZA' && (
              <input
                aria-label="Detalle de la cobranza"
                placeholder="¿A qué corresponde el cobro?"
                maxLength={120}
                className="mt-1 w-full rounded border border-black/15 bg-white px-2 py-1 text-xs"
                value={c.detalle}
                onChange={(e) => cambiar(i, { detalle: e.target.value })}
              />
            )}
            {notaDe(c.concepto) && <p className="mt-1 text-xs text-gris">{notaDe(c.concepto)}</p>}
            {c.monto > 0 && (
              <label className="mt-1 flex items-center justify-end gap-2 text-xs text-gris">
                Vence
                <input
                  type="date"
                  aria-label={`Vencimiento ${etiquetaConcepto(c.concepto)}`}
                  className="rounded border border-black/15 bg-white px-2 py-1 text-xs text-tinta"
                  value={c.vencimiento ?? ''}
                  onChange={(e) => cambiar(i, { vencimiento: e.target.value || null })}
                />
              </label>
            )}
          </div>
        ))}
      </div>
      <p className="mt-2 text-right text-sm">
        Total del mes <b>{formatoCLP(total)}</b>
      </p>

      <label className={`${etiqueta} mt-3`}>
        Estado de cobro
        <select className={`${campo} mt-1`} value={estado} onChange={(e) => setEstado(e.target.value as EstadoObligacion)}>
          {Object.entries(ESTADOS_OBLIGACION).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>

      <div className="mt-3 rounded-lg border border-rosado p-3 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={postergar} onChange={(e) => setPostergar(e.target.checked)} />
          Impuestos postergados este mes
        </label>
        {postergar && (
          <label className={`${etiqueta} mt-2`}>
            Nuevo vencimiento
            <input type="date" className={`${campo} mt-1`} value={postergarHasta} onChange={(e) => setPostergarHasta(e.target.value)} />
            <span className="mt-1 block font-normal">
              El monto de impuestos pasa como «Postergación» al mes de ese vencimiento y sale de este mes.
            </span>
          </label>
        )}
      </div>

      <button
        type="button"
        className={`${botonPrimario} mt-3 w-full`}
        onClick={() => {
          if (postergar && !postergarHasta) return avisar('❌ Indica el nuevo vencimiento de los impuestos.')
          ejecutar(() =>
            guardarMes(datos, {
              empresaId: empresa.id,
              periodo,
              estado,
              conceptos,
              postergarHasta: postergar ? postergarHasta : null,
            }),
          )
        }}
      >
        Guardar obligación
      </button>

      <h3 className="mb-2 mt-6 text-sm font-semibold text-azul">Mensaje al cliente</h3>
      <select className={campo} value={tipoMensaje} onChange={(e) => setTipoMensaje(e.target.value as typeof tipoMensaje)}>
        <option value="mensual">Obligación mensual</option>
        <option value="pendientes">Cobros pendientes acumulados</option>
      </select>
      <textarea readOnly aria-label="Mensaje al cliente" className={`${campo} mt-2 font-mono text-xs`} rows={12} value={mensaje} />
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className={boton}
          onClick={() => navigator.clipboard.writeText(mensaje).then(() => avisar('✅ Mensaje copiado'))}
        >
          Copiar mensaje
        </button>
        <button
          type="button"
          className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          disabled={!empresa.telefono}
          title={empresa.telefono ? '' : 'La empresa no tiene teléfono registrado'}
          onClick={() => window.open(enlaceWhatsApp(empresa.telefono, mensaje), '_blank', 'noopener,noreferrer')}
        >
          Enviar por WhatsApp
        </button>
        {tipoMensaje === 'pendientes' && (
          <button
            type="button"
            className={boton}
            onClick={async () =>
              avisar(
                (await copiarImagen(imagenDeuda(deuda)))
                  ? '✅ Imagen de cobros pendientes copiada'
                  : '❌ Tu navegador no permite copiar imágenes',
              )
            }
          >
            Copiar imagen
          </button>
        )}
      </div>
    </>
  )
}
