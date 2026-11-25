import { useEffect, useRef, useState, type ReactNode } from 'react'
import { boton, botonPeligro, botonPrimario, campo, tarjeta } from '../../components/ui'
import { formatoRut } from '../../lib/formato'
import type { Datos, Empresa } from '../../types/datos'
import { MESES, type Periodo } from '../obligaciones/calculos'
import { copiarImagen, descargarImagen } from '../obligaciones/imagenes'
import { enlaceWhatsApp } from '../obligaciones/mensajes'
import { almacenF29 } from './almacen'
import {
  ajustar,
  aplicarIvaSugerido,
  calcular,
  dinero,
  editarFila,
  ivaAutomatico,
  ivaSugerido,
  leerMonto,
  mensajeCliente,
  resumenTexto,
  type CampoAuto,
  type CampoManual,
  type Fila,
  type Proyeccion,
  type Tabla,
} from './calculos'
import { archivosAjenos, cargarRcv, proyeccionInicial } from './cargar'
import { asegurarPermiso, buscarRcv, carpetaDisponible, carpetaGuardada, permisoVigente } from './carpeta'
import { imagenInforme } from './informe'
import type { ClaveFila, Montos } from './rcv'

const entrada =
  'w-full min-w-24 rounded border border-black/15 bg-white px-2 py-1 text-right text-sm tabular-nums focus:border-azul focus:outline-none'

/** Casilla de dinero: muestra separador de miles y se edita como número simple. */
function CeldaMonto({ valor, etiqueta, onCambiar }: { valor: number; etiqueta: string; onCambiar: (n: number) => void }) {
  const [texto, setTexto] = useState<string | null>(null)
  return (
    <input
      inputMode="numeric"
      aria-label={etiqueta}
      className={entrada}
      value={texto ?? Math.round(valor).toLocaleString('es-CL')}
      onFocus={(e) => {
        setTexto(valor ? String(Math.round(valor)) : '')
        requestAnimationFrame(() => e.target.select())
      }}
      onChange={(e) => {
        setTexto(e.target.value)
        onCambiar(leerMonto(e.target.value))
      }}
      onBlur={() => setTexto(null)}
    />
  )
}

function Linea({ nombre, children, clase = '' }: { nombre: ReactNode; children: ReactNode; clase?: string }) {
  return (
    <div className={`flex items-center justify-between gap-3 px-3 py-1.5 text-sm ${clase}`}>
      <span>{nombre}</span>
      <div className="w-40 shrink-0 text-right tabular-nums">{children}</div>
    </div>
  )
}

interface Props {
  empresa: Empresa
  datos: Datos
  periodo: Periodo
  proyeccion: Proyeccion | undefined
  avisar: (texto: string) => void
  onVolver: () => void
}

export function ProyeccionEmpresa({ empresa, datos, periodo, proyeccion, avisar, onVolver }: Props) {
  const p = proyeccion ?? proyeccionInicial(datos, empresa, periodo)
  const r = calcular(p)
  const guardar = (nueva: Proyeccion) => almacenF29.guardar(empresa.id, nueva)
  const selector = useRef<HTMLInputElement>(null)
  const [ocupado, setOcupado] = useState(false)
  /** Estado de la búsqueda automática en la carpeta RCV. */
  const [carpeta, setCarpeta] = useState<'' | 'buscando' | 'sin_permiso' | 'sin_carpeta'>('')
  const [avisosBusqueda, setAvisosBusqueda] = useState<string[]>([])
  const mes = MESES[periodo.mes - 1].toUpperCase()
  const encabezado = { razon: empresa.razon_social, rut: formatoRut(empresa.rut), mes, anio: periodo.anio }
  const mensaje = mensajeCliente(r)

  /** Carga CSV. A mano (respaldo) pide confirmaciones; desde la carpeta no, porque ya vienen filtrados. */
  async function cargar(archivos: File[], o: { manual: boolean; avisos?: string[] }) {
    if (!archivos.length) return
    if (o.manual) {
      const ajenos = archivosAjenos(archivos, empresa, periodo)
      if (ajenos.length && !confirm(`Estos archivos parecen de otro RUT o de otro período:\n\n${ajenos.join('\n')}\n\n¿Cargarlos de todos modos?`)) return
      if (!confirm('ANTES DE CONTINUAR\n\n¿Realizaste el acuse de recibo de las facturas correspondientes?\n\nAceptar = SÍ\nCancelar = NO'))
        return avisar('Proceso detenido: primero realiza el acuse de recibo.')
    }
    setOcupado(true)
    try {
      const base = almacenF29.leer().proyecciones[empresa.id] ?? p
      const res = await cargarRcv(base, archivos)
      res.proyeccion.avisos = [...(o.avisos ?? []), ...res.proyeccion.avisos]
      setAvisosBusqueda([])
      guardar(res.proyeccion)
      avisar(`✅ Cargado: ${res.ventas} archivo(s) de ventas y ${res.compras} de compras.`)
    } catch (e) {
      avisar(`❌ ${e instanceof Error ? e.message : 'No se pudieron leer los CSV.'}`)
    } finally {
      setOcupado(false)
    }
  }

  /** Busca en la carpeta RCV los archivos del RUT y período, y los procesa. */
  async function desdeCarpeta(automatico: boolean) {
    if (
      !automatico &&
      almacenF29.leer().proyecciones[empresa.id] &&
      !confirm('Se reemplazarán los montos de ventas y compras con los CSV de la carpeta, incluidas las correcciones manuales. ¿Continuar?')
    )
      return
    setCarpeta('buscando')
    try {
      const { archivos, avisos } = await buscarRcv(empresa.rut, periodo)
      setCarpeta('')
      if (!archivos.length) {
        setAvisosBusqueda(avisos)
        if (!automatico) avisar('⚠ No se encontraron CSV de esta empresa y período en la carpeta.')
        return
      }
      await cargar(archivos, { manual: false, avisos })
    } catch {
      setCarpeta((await carpetaGuardada()) ? 'sin_permiso' : 'sin_carpeta')
    }
  }

  // Al abrir una proyección nueva, carga sola los CSV desde la carpeta autorizada.
  // Si ya hay una proyección en esta sesión, no la toca: puede tener correcciones.
  useEffect(() => {
    if (proyeccion || !carpetaDisponible()) return
    let vigente = true
    ;(async () => {
      if (!(await permisoVigente())) {
        if (vigente) setCarpeta((await carpetaGuardada()) ? 'sin_permiso' : 'sin_carpeta')
        return
      }
      if (vigente) await desdeCarpeta(true)
    })()
    return () => {
      vigente = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir la ficha (se reinicia con `key`)
  }, [])

  const manual = (c: CampoManual, nombre: string) => (
    <Linea nombre={nombre}>
      <CeldaMonto valor={p.manual[c]} etiqueta={nombre} onCambiar={(n) => guardar({ ...p, manual: { ...p.manual, [c]: n } })} />
    </Linea>
  )
  /** Casilla con valor calculado: se puede reemplazar a mano y volver al cálculo. */
  const auto = (c: CampoAuto, nombre: string, origen: string) => (
    <Linea
      nombre={
        <>
          {nombre}
          {c in p.ajustes && (
            <button type="button" className="ml-2 text-xs text-azul underline" onClick={() => guardar(ajustar(p, c, null))}>
              ↺ {origen}: {dinero(r.calculado[c])}
            </button>
          )}
        </>
      }
    >
      <CeldaMonto valor={r.valor[c]} etiqueta={nombre} onCambiar={(n) => guardar(ajustar(p, c, n))} />
    </Linea>
  )
  /** IVA de una fila, editable también desde la determinación. */
  const ivaDe = (tabla: Tabla, clave: ClaveFila, nombre: string) => (
    <Linea nombre={nombre}>
      <CeldaMonto
        valor={p[tabla].find((f) => f.clave === clave)?.iva ?? 0}
        etiqueta={`${nombre} (determinación)`}
        onCambiar={(n) => guardar(editarFila(p, tabla, clave, 'iva', n))}
      />
    </Linea>
  )

  const planilla = (tabla: Tabla, titulo: string, filas: Fila[], total: Montos, ivaTitulo: string) => (
    <section className={`${tarjeta} overflow-x-auto`}>
      <h3 className="rounded-t-xl bg-azul px-3 py-2 text-sm font-semibold text-white">{titulo}</h3>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-gris">
            <th className="px-3 py-2 text-left font-medium">Detalle</th>
            {['Exento', 'Neto', ivaTitulo, 'Total'].map((t) => (
              <th key={t} className="px-2 py-2 text-right font-medium">
                {t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-black/5">
          {filas.map((f) => (
            <tr key={f.clave}>
              <td className="px-3 py-1.5 text-xs font-medium">
                {f.etiqueta}
                {!ivaAutomatico(f.clave) && f.neto !== 0 && f.iva !== ivaSugerido(f) && (
                  <button
                    type="button"
                    className="ml-2 whitespace-nowrap text-azul underline"
                    title="Reemplaza el IVA de esta fila por el 19 % del neto"
                    onClick={() => guardar(aplicarIvaSugerido(p, tabla, f.clave))}
                  >
                    IVA 19 %: {dinero(ivaSugerido(f))}
                  </button>
                )}
              </td>
              {(['exento', 'neto', 'iva', 'total'] as const).map((c) => (
                <td key={c} className="px-1 py-1">
                  <CeldaMonto valor={f[c]} etiqueta={`${f.etiqueta} ${c}`} onCambiar={(n) => guardar(editarFila(p, tabla, f.clave, c, n))} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-rosado font-semibold text-azul-oscuro">
            <td className="px-3 py-2">TOTALES</td>
            {(['exento', 'neto', 'iva', 'total'] as const).map((c) => (
              <td key={c} className="px-3 py-2 text-right tabular-nums">
                {dinero(total[c])}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </section>
  )

  const subtitulo = 'bg-gris-claro px-3 py-1.5 text-xs font-semibold text-azul'
  const subtotal = 'bg-rosado/60 font-semibold'

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-gris">PROYECCIÓN MENSUAL F29</p>
          <h1 className="text-2xl font-semibold tracking-tight text-azul">{empresa.razon_social}</h1>
          <p className="text-sm text-gris">
            RUT {formatoRut(empresa.rut)} · {mes} {periodo.anio}
          </p>
        </div>
        <button type="button" className={boton} onClick={onVolver}>
          ← Volver al panel
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <input
          ref={selector}
          type="file"
          accept=".csv"
          multiple
          hidden
          onChange={(e) => {
            cargar([...(e.target.files ?? [])], { manual: true })
            e.target.value = ''
          }}
        />
        {carpetaDisponible() &&
          (carpeta === 'sin_permiso' ? (
            <button
              type="button"
              className={botonPrimario}
              onClick={async () => {
                if (await asegurarPermiso()) await desdeCarpeta(true)
                else avisar('El navegador no autorizó la lectura de la carpeta.')
              }}
            >
              Autorizar carpeta y cargar CSV
            </button>
          ) : (
            <button
              type="button"
              className={botonPrimario}
              disabled={ocupado || carpeta === 'buscando' || carpeta === 'sin_carpeta'}
              onClick={() => desdeCarpeta(false)}
            >
              {carpeta === 'buscando' || ocupado ? 'Buscando CSV…' : 'Volver a buscar en la carpeta'}
            </button>
          ))}
        <button type="button" className={boton} disabled={ocupado} onClick={() => selector.current?.click()}>
          Cargar CSV a mano
        </button>
        <button type="button" className={boton} onClick={() => navigator.clipboard.writeText(mensaje).then(() => avisar('✅ Mensaje copiado para WhatsApp'))}>
          Copiar mensaje
        </button>
        <button
          type="button"
          className={boton}
          onClick={() => navigator.clipboard.writeText(resumenTexto(encabezado, p, r)).then(() => avisar('✅ Resumen copiado'))}
        >
          Copiar resumen
        </button>
        <button
          type="button"
          className={botonPrimario}
          onClick={async () => {
            const imagen = imagenInforme(encabezado, p, r)
            if (await copiarImagen(imagen)) avisar('✅ Informe copiado como imagen. Pégalo directo en WhatsApp.')
            else {
              descargarImagen(imagen, `Informe_${empresa.razon_social.replace(/[^a-z0-9]+/gi, '_')}.png`)
              avisar('El navegador bloqueó copiar la imagen; se descargó el PNG como respaldo.')
            }
          }}
        >
          Copiar informe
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
        <button
          type="button"
          className={botonPeligro}
          onClick={() => confirm('¿Limpiar esta proyección y volver a los valores sugeridos?') && almacenF29.quitar(empresa.id)}
        >
          Limpiar proyección
        </button>
      </div>

      <p className="mt-2 text-xs text-gris">
        {p.archivos.length > 0
          ? `Archivos utilizados: ${p.archivos.join(' · ')}`
          : carpeta === 'buscando'
            ? 'Buscando los CSV de esta empresa y período en la carpeta RCV…'
            : carpeta === 'sin_carpeta'
              ? 'Aún no hay carpeta RCV configurada: configúrala en el panel de Proyección F29, o carga los CSV a mano.'
              : carpeta === 'sin_permiso'
                ? 'El navegador pide confirmar el acceso a la carpeta RCV antes de leerla.'
                : !carpetaDisponible()
                  ? 'La carga automática requiere Chrome o Edge de escritorio. Carga los CSV a mano.'
                  : ''}
        {p.archivos.length > 0 && ' · Recuerda realizar el acuse de recibo de las facturas antes de informar al cliente.'}
      </p>
      {[...avisosBusqueda, ...p.avisos].length > 0 && (
        <ul role="alert" className="mt-3 space-y-1 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {[...avisosBusqueda, ...p.avisos].map((a) => (
            <li key={a}>⚠ {a}</li>
          ))}
        </ul>
      )}

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        {planilla('ventas', 'VENTAS', p.ventas, r.totalVentas, 'IVA DF')}
        {planilla('compras', 'COMPRAS', p.compras, r.totalCompras, 'IVA CF')}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <section className={`${tarjeta} divide-y divide-black/5 overflow-hidden`}>
          <h3 className="bg-azul px-3 py-2 text-sm font-semibold text-white">DETERMINACIÓN ESTIMADA F29</h3>
          <p className={subtitulo}>IVA DEL PERÍODO</p>
          {ivaDe('ventas', 'factura', 'IVA CON FACTURA ELECTRÓNICA')}
          {ivaDe('ventas', 'comprobante', 'IVA COMPROBANTE ELECTRÓNICOS')}
          {ivaDe('ventas', 'boleta', 'IVA BOLETA ELECTRÓNICA')}
          {ivaDe('ventas', 'fcompra', 'IVA NO RETENIDO EN FACTURAS DE COMPRA (46)')}
          {ivaDe('ventas', 'nc', 'IVA NOTA DE CRÉDITO')}
          {ivaDe('ventas', 'nd', 'IVA NOTA CON DÉBITO')}
          <Linea nombre="IVA DÉBITO (VENTAS)" clase={subtotal}>
            {dinero(r.ivaDebito)}
          </Linea>

          {ivaDe('compras', 'factura', 'IVA CON FACTURAS')}
          {ivaDe('compras', 'fcompra', 'IVA FACTURAS DE COMPRA (46)')}
          {ivaDe('compras', 'nd', 'NOTA DE DÉBITO')}
          {ivaDe('compras', 'nc', 'NOTA DE CRÉDITO')}
          {manual('importacion', 'IMPORTACIÓN')}
          {manual('remanenteAnterior', 'REM. MES ANTERIOR')}
          <Linea nombre="IVA CRÉDITO (COMPRAS)" clase={subtotal}>
            {dinero(r.ivaCredito)}
          </Linea>

          <Linea nombre={r.esRemanente ? 'REMANENTE' : 'IMPUESTO'} clase={`font-semibold ${r.esRemanente ? 'text-emerald-700' : ''}`}>
            {r.esRemanente ? '-' : ''}
            {dinero(Math.abs(r.impuesto))}
          </Linea>
          {auto('ivaRetenido', 'IVA RETENIDO POR PAGAR', 'según CSV')}
          {manual('imptoUnico', 'IMPTO. ÚNICO')}
          {manual('ptmoRem', '3% PTMO. SOLIDARIO REM.')}
          {manual('ptmoHon', '3% PTMO. SOLIDARIO HON.')}
          {manual('retencion1525', 'RETENCIÓN 15,25%')}
          {auto('basePpm', 'BASE P.P.M (neto + exento)', 'calculada')}
          <Linea
            nombre={
              <span className="flex flex-wrap items-center gap-2">
                P.P.M
                <input
                  type="number"
                  step="0.001"
                  min={0}
                  aria-label="Tasa PPM (%)"
                  className="w-20 rounded border border-black/15 px-2 py-1 text-right text-sm"
                  value={p.tasaPpm}
                  onChange={(e) => guardar({ ...p, tasaPpm: Number(e.target.value) })}
                />
                %
                {'ppm' in p.ajustes && (
                  <button type="button" className="text-xs text-azul underline" onClick={() => guardar(ajustar(p, 'ppm', null))}>
                    ↺ calculado: {dinero(r.calculado.ppm)}
                  </button>
                )}
              </span>
            }
          >
            <CeldaMonto valor={r.valor.ppm} etiqueta="P.P.M" onCambiar={(n) => guardar(ajustar(p, 'ppm', n))} />
          </Linea>

          <Linea nombre="IMPTO. A PAGAR" clase="bg-azul/10 font-semibold text-azul-oscuro">
            {dinero(r.imptoAPagar)}
          </Linea>
          {manual('cotizaciones', 'COTIZACIONES APROX.')}
          {auto('honorarios', 'HONORARIOS', 'según Obligación mensual')}
          {auto('cuotaConvenio', 'CUOTA CONVENIO', 'según convenio')}
          <Linea nombre="TOTAL A PAGAR" clase="bg-azul font-semibold text-white">
            {dinero(r.total)}
          </Linea>
        </section>

        <div className="space-y-4">
          <section className="rounded-xl bg-rosado p-4">
            <p className="text-xs font-semibold text-azul-oscuro">RECOMENDACIÓN BAJAR IMPUESTO A PAGAR</p>
            <p className="mt-1 text-2xl font-semibold text-azul">{dinero(r.recomendado)}</p>
            <p className="mt-1 text-xs text-azul-oscuro">Compras con factura aproximadas para aumentar crédito fiscal antes del cierre.</p>
          </section>
          <section className={`${tarjeta} p-4`}>
            <h3 className="text-sm font-semibold text-azul">Mensaje al cliente</h3>
            <textarea readOnly aria-label="Mensaje al cliente" rows={14} className={`${campo} mt-2 font-mono text-xs`} value={mensaje} />
          </section>
          <p className="text-xs text-gris">
            Esta proyección se conserva mientras la aplicación esté abierta. No se guarda historial: al recargar o
            cerrar se pierde.
          </p>
        </div>
      </div>
    </div>
  )
}
