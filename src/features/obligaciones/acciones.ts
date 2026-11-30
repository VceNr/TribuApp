import { repo } from '../../datos/repositorio'
import { limpiarRut, rutValido } from '../../lib/formato'
import type {
  Cargo,
  Convenio,
  Datos,
  Empresa,
  EstadoF29,
  EstadoObligacion,
  EstadoServicio,
  EstadoTarea,
  Obligacion,
  Pago,
  Servicio,
  ServicioCuota,
} from '../../types/datos'
import { estaFacturado, nuevoItem } from '../facturacion/calculos'
import {
  CONCEPTOS,
  MESES,
  PAGO_TODO,
  TIPOS_SERVICIO,
  antesDelInicio,
  conceptoDeServicio,
  honorariosAntesDelInicio,
  hoyChile,
  indicePeriodo,
  inicioServicios,
  nuevaObligacion,
  type Periodo,
} from './calculos'
import { FACTURA_EN_ULTIMA_CUOTA, estadoDeServicio, pagosDeServicio, periodoDeFacturacion, type CuotaBorrador } from './servicios'

/** Escrituras de Obligaciones. Validan y luego guardan a través del repositorio. */

const id = () => crypto.randomUUID()
const ahora = () => new Date().toISOString()
const entero = (n: unknown) => Math.max(0, Math.round(Number(n) || 0))

export type EmpresaBorrador = Omit<Empresa, 'id' | 'creado_en'> & { id?: string }

/**
 * Guarda la empresa. Con `quitarHonorariosAnteriores`, elimina los cargos de
 * honorarios de meses anteriores a su inicio de servicios. Los pagos y abonos
 * se conservan y vuelven a aplicarse a los cobros vigentes; los demás
 * conceptos (impuestos, cotizaciones, etc.) de esos meses no se tocan.
 */
export async function guardarEmpresa(datos: Datos, b: EmpresaBorrador, opciones: { quitarHonorariosAnteriores?: boolean } = {}) {
  const razon_social = b.razon_social.trim()
  if (!razon_social) throw new Error('La razón social es obligatoria.')
  const rutLimpio = limpiarRut(b.rut)
  if (rutLimpio && !rutValido(rutLimpio)) throw new Error('El RUT no es válido. Revisa el dígito verificador.')
  const duplicada = datos.empresas.find(
    (e) =>
      e.id !== b.id &&
      (rutLimpio
        ? limpiarRut(e.rut) === rutLimpio
        : e.razon_social.trim().toLocaleLowerCase('es-CL') === razon_social.toLocaleLowerCase('es-CL')),
  )
  if (duplicada) throw new Error(`Esa empresa ya está registrada como ${duplicada.razon_social}.`)

  const anterior = datos.empresas.find((e) => e.id === b.id)
  const empresa: Empresa = {
    ...b,
    id: anterior?.id ?? id(),
    creado_en: anterior?.creado_en ?? ahora(),
    razon_social,
    rut: rutLimpio ? `${rutLimpio.slice(0, -1)}-${rutLimpio.slice(-1)}` : '',
    telefono: b.telefono.replace(/\D/g, ''),
    honorario_mensual: entero(b.honorario_mensual),
    tasa_ppm: Math.max(0, Number(b.tasa_ppm) || 0),
    // Se guarda el primer día del mes de inicio de servicios.
    fecha_ingreso: /^\d{4}-\d{2}/.test(b.fecha_ingreso ?? '') ? `${b.fecha_ingreso!.slice(0, 7)}-01` : null,
  }
  await repo.guardar('empresas', [empresa])
  const inicio = inicioServicios(empresa)
  if (opciones.quitarHonorariosAnteriores && inicio)
    await repo.eliminar('cargos', honorariosAntesDelInicio(datos, empresa.id, inicio).map((c) => c.id))
  return empresa
}

/** Las empresas no se eliminan: se archivan y conservan todo su historial. */
export async function archivarEmpresa(empresa: Empresa, activa: boolean) {
  await repo.guardar('empresas', [{ ...empresa, activa }])
}

export interface ConceptoBorrador {
  concepto: string
  monto: number
  vencimiento: string | null
  /** Solo Cobranza: a qué corresponde. */
  detalle: string
}

export async function guardarMes(
  datos: Datos,
  p: {
    empresaId: string
    periodo: Periodo
    estado: EstadoObligacion
    conceptos: ConceptoBorrador[]
    /** Fecha ISO del nuevo vencimiento si los impuestos del mes se postergan. */
    postergarHasta: string | null
  },
) {
  const buscar = (per: Periodo) =>
    datos.obligaciones.find(
      (o) => o.empresa_id === p.empresaId && o.anio === per.anio && o.mes === per.mes,
    )
  const obligaciones: Obligacion[] = []
  // Solo cambia el estado de cobro: el F29 se maneja en su propia pestaña.
  const ob: Obligacion = { ...(buscar(p.periodo) ?? nuevaObligacion(id(), p.empresaId, p.periodo)), estado: p.estado }
  obligaciones.push(ob)

  const existentes = datos.cargos.filter((c) => c.obligacion_id === ob.id)
  const empresa = datos.empresas.find((e) => e.id === p.empresaId)
  // Un honorario dejado en $0 se guarda, para que el honorario predeterminado no vuelva a proponerse.
  const guardaCero = (concepto: string) =>
    concepto === 'HONORARIOS' && !!empresa && empresa.honorario_mensual > 0 && !antesDelInicio(empresa, p.periodo)
  const cargos: Cargo[] = []
  p.conceptos.forEach((c, orden) => {
    const monto = entero(c.monto)
    const previo = existentes.find((x) => x.concepto === c.concepto)
    if (!previo && monto === 0 && !guardaCero(c.concepto)) return
    cargos.push({
      id: previo?.id ?? id(),
      obligacion_id: ob.id,
      concepto: c.concepto,
      monto,
      orden,
      vencimiento: monto > 0 ? c.vencimiento || null : null,
      nota: previo?.nota ?? '',
      detalle: c.concepto === 'COBRANZA' && monto > 0 ? c.detalle.trim() : '',
      // Lo que viene de cuotas de servicios se mantiene; el resto es lo digitado.
      monto_servicios: previo?.monto_servicios ?? 0,
    })
  })

  if (p.postergarHasta) {
    const impuestos = cargos.find((c) => c.concepto === 'IMPUESTOS')
    if (!impuestos || impuestos.monto <= 0) throw new Error('Ingresa el monto de impuestos que se posterga.')
    const [anio, mes] = p.postergarHasta.split('-').map(Number)
    if (!anio || !mes || indicePeriodo({ anio, mes }) <= indicePeriodo(p.periodo))
      throw new Error('El nuevo vencimiento debe caer en un mes posterior al período.')

    // La postergación pasa a ser un cargo del mes en que vence: un solo registro de la deuda.
    let destino = buscar({ anio, mes })
    if (!destino) {
      destino = nuevaObligacion(id(), p.empresaId, { anio, mes })
      obligaciones.push(destino)
    }
    const destinoId = destino.id
    const previa = datos.cargos.find((c) => c.obligacion_id === destinoId && c.concepto === 'POSTERGACION')
    const origen = `Impuestos de ${MESES[p.periodo.mes - 1]} ${p.periodo.anio}`
    cargos.push({
      id: previa?.id ?? id(),
      obligacion_id: destinoId,
      concepto: 'POSTERGACION',
      monto: (previa?.monto ?? 0) + impuestos.monto,
      orden: previa?.orden ?? CONCEPTOS.indexOf('POSTERGACION'),
      vencimiento: p.postergarHasta,
      nota: previa?.nota ? `${previa.nota}; ${origen}` : origen,
      detalle: '',
      monto_servicios: previa?.monto_servicios ?? 0,
    })
    impuestos.monto = 0
    impuestos.vencimiento = null
  }

  await repo.guardar('obligaciones', obligaciones)
  await repo.guardar('cargos', cargos)
}

export interface PagoBorrador {
  monto: number
  fecha: string
  glosa: string
  concepto_destino: string
}

function validarPago(b: PagoBorrador) {
  if (entero(b.monto) <= 0) throw new Error('Ingresa un monto mayor que cero.')
  if (b.concepto_destino !== PAGO_TODO && !CONCEPTOS.includes(b.concepto_destino))
    throw new Error('Selecciona un concepto válido.')
}

export async function registrarPago(empresaId: string, periodo: Periodo, b: PagoBorrador) {
  validarPago(b)
  await repo.guardar('pagos', [
    {
      id: id(),
      empresa_id: empresaId,
      ...periodo,
      fecha: b.fecha || hoyChile(),
      monto: entero(b.monto),
      glosa: b.glosa.trim(),
      concepto_destino: b.concepto_destino,
      creado_en: ahora(),
    },
  ])
}

export async function editarPago(pago: Pago, b: PagoBorrador) {
  validarPago(b)
  await repo.guardar('pagos', [
    { ...pago, fecha: b.fecha || pago.fecha, monto: entero(b.monto), glosa: b.glosa.trim(), concepto_destino: b.concepto_destino },
  ])
}

export async function eliminarPago(pagoId: string) {
  await repo.eliminar('pagos', [pagoId])
}

export async function guardarConvenio(c: Omit<Convenio, 'id'> & { id?: string }) {
  if (entero(c.cuota) <= 0) throw new Error('Ingresa el valor de la cuota.')
  if (entero(c.cuotas_total) <= 0) throw new Error('Ingresa el número de cuotas.')
  await repo.guardar('convenios', [
    { ...c, id: c.id ?? id(), descripcion: c.descripcion.trim() || 'Convenio', cuota: entero(c.cuota), cuotas_total: entero(c.cuotas_total) },
  ])
}

export async function eliminarConvenio(convenioId: string) {
  await repo.eliminar('convenios', [convenioId])
}

// ---------------------------------------------------------------------------
// F29: independiente del estado de cobro
// ---------------------------------------------------------------------------

export interface CambioF29 {
  f29_estado?: EstadoF29
  f29_fecha?: string | null
  f29_notas?: string
}

/**
 * Cambia el control del F29 de una empresa en un período. No toca el estado de
 * cobro ni los pagos. Al marcar «Enviado» sin fecha, propone la de hoy.
 */
export async function guardarF29(datos: Datos, empresaId: string, periodo: Periodo, cambio: CambioF29) {
  const previa =
    datos.obligaciones.find((o) => o.empresa_id === empresaId && o.anio === periodo.anio && o.mes === periodo.mes) ??
    nuevaObligacion(id(), empresaId, periodo)
  const ob: Obligacion = { ...previa, ...cambio }
  if (cambio.f29_estado === 'enviado' && !ob.f29_fecha) ob.f29_fecha = hoyChile()
  if (cambio.f29_estado && cambio.f29_estado !== 'enviado') ob.f29_fecha = null
  ob.f29_notas = ob.f29_notas.trim()
  await repo.guardar('obligaciones', [ob])
}

// ---------------------------------------------------------------------------
// Servicios: ficha propia, checklist, cuotas y facturación
// ---------------------------------------------------------------------------

export interface ServicioBorrador {
  /** Vacío para un servicio nuevo. */
  id?: string
  empresa: Empresa
  tipo: string
  fecha: string
  estado: EstadoServicio
  notas: string
  checklist: Record<string, EstadoTarea>
  valor_total: number
  cuotas: CuotaBorrador[]
}

const pesos = (n: number) => `$${Math.round(n).toLocaleString('es-CL')}`

/**
 * Lleva la suma de las cuotas de un concepto a la obligación mensual de cada mes
 * afectado. El cargo conserva lo digitado a mano (monto menos monto_servicios) y
 * reemplaza, nunca suma, la parte que viene de servicios.
 */
async function sincronizarCargos(
  datos: Datos,
  empresaId: string,
  concepto: string,
  afectadas: Pick<ServicioCuota, 'anio' | 'mes'>[],
  cuotasTodas: ServicioCuota[],
  serviciosTodos: Servicio[],
) {
  const servicios = new Map(serviciosTodos.map((s) => [s.id, s]))
  const delConcepto = cuotasTodas.filter((c) => {
    const s = servicios.get(c.servicio_id)
    return s && s.empresa_id === empresaId && conceptoDeServicio(s.tipo) === concepto
  })
  const periodos = [...new Map(afectadas.map((p) => [indicePeriodo(p), { anio: p.anio, mes: p.mes }])).values()]
  const obligaciones: Obligacion[] = []
  const cargos: Cargo[] = []
  for (const p of periodos) {
    const delMes = delConcepto.filter((c) => c.anio === p.anio && c.mes === p.mes)
    const deServicios = delMes.reduce((s, c) => s + c.monto, 0)
    let ob = datos.obligaciones.find((o) => o.empresa_id === empresaId && o.anio === p.anio && o.mes === p.mes)
    const obId = ob?.id
    const cargo = obId ? datos.cargos.find((c) => c.obligacion_id === obId && c.concepto === concepto) : undefined
    if (!cargo && deServicios === 0) continue
    if (!ob) {
      ob = nuevaObligacion(id(), empresaId, p)
      obligaciones.push(ob)
    }
    const manual = Math.max(0, (cargo?.monto ?? 0) - (cargo?.monto_servicios ?? 0))
    const venceCuotas = delMes.map((c) => c.vencimiento).filter((v): v is string => !!v).sort()[0] ?? null
    cargos.push({
      id: cargo?.id ?? id(),
      obligacion_id: ob.id,
      concepto,
      monto: manual + deServicios,
      orden: cargo?.orden ?? CONCEPTOS.indexOf(concepto),
      // Si el cobro es solo de cuotas, vence cuando vence la cuota.
      vencimiento: manual > 0 ? (cargo?.vencimiento ?? venceCuotas) : venceCuotas,
      nota: cargo?.nota ?? '',
      detalle: cargo?.detalle ?? '',
      monto_servicios: deServicios,
    })
  }
  await repo.guardar('obligaciones', obligaciones)
  await repo.guardar('cargos', cargos)
}

/**
 * Guarda un servicio nuevo o editado: su ficha, sus cuotas (traspasadas a la
 * obligación mensual) y un único registro en Facturación por el valor total.
 * Devuelve avisos para mostrar, por ejemplo si la factura ya estaba emitida.
 */
export async function guardarServicio(datos: Datos, b: ServicioBorrador): Promise<string[]> {
  const anterior = b.id ? datos.servicios.find((s) => s.id === b.id) : undefined
  const tipo = anterior?.tipo ?? b.tipo
  if (!TIPOS_SERVICIO.includes(tipo) && !anterior) throw new Error('Selecciona un tipo de servicio.')
  const total = entero(b.valor_total)
  const cuotas = b.cuotas.map((c) => ({ ...c, monto: entero(c.monto) }))
  const suma = cuotas.reduce((s, c) => s + c.monto, 0)
  if (total > 0 && !cuotas.length) throw new Error('Genera las cuotas del servicio antes de guardar.')
  if (cuotas.length && suma !== total)
    throw new Error(`Las cuotas suman ${pesos(suma)} y el valor total es ${pesos(total)}. Ajusta los montos.`)

  // Las cuotas con pagos también se pueden cambiar: la ficha pide confirmación antes
  // (ver `cuotasPagadasAfectadas`) y los pagos se vuelven a aplicar a los cobros vigentes.

  const servicio: Servicio = {
    id: anterior?.id ?? id(),
    empresa_id: b.empresa.id,
    tipo,
    fecha: anterior?.fecha ?? b.fecha,
    estado: b.estado,
    notas: b.notas.trim(),
    checklist: b.checklist,
    valor_total: total,
    creado_en: anterior?.creado_en ?? ahora(),
  }
  servicio.estado = estadoDeServicio(servicio)

  const finales: ServicioCuota[] = cuotas.map((c) => ({
    id: c.id || id(),
    servicio_id: servicio.id,
    numero: c.numero,
    anio: c.anio,
    mes: c.mes,
    monto: c.monto,
    vencimiento: c.vencimiento || null,
  }))
  const viejas = datos.servicio_cuotas.filter((c) => c.servicio_id === servicio.id)
  const quitar = viejas.filter((v) => !finales.some((f) => f.id === v.id)).map((v) => v.id)

  await repo.guardar('servicios', [servicio])
  await repo.eliminar('servicio_cuotas', quitar)
  await repo.guardar('servicio_cuotas', finales)
  await sincronizarCargos(
    datos,
    servicio.empresa_id,
    conceptoDeServicio(tipo),
    [...viejas, ...finales],
    [...datos.servicio_cuotas.filter((c) => c.servicio_id !== servicio.id), ...finales],
    [...datos.servicios.filter((s) => s.id !== servicio.id), servicio],
  )

  // Facturación: un solo registro por el valor total, nunca dividido en cuotas.
  // Operación Renta AT 2027 se factura en el mes de su última cuota; los demás, en el mes de registro.
  const avisos: string[] = []
  const item = datos.facturacion_items.find((f) => f.servicio_id === servicio.id)
  const { anio, mes } = periodoDeFacturacion(servicio, finales)
  if (!item) {
    await repo.guardar('facturacion_items', [
      nuevoItem({
        id: id(),
        anio,
        mes,
        tipo: 'otro',
        empresa_id: b.empresa.id,
        nombre: b.empresa.razon_social,
        rut: b.empresa.rut,
        monto: total,
        glosa: tipo.toUpperCase(),
        servicio_id: servicio.id,
        creado_en: ahora(),
      }),
    ])
  } else {
    const registrado = estaFacturado(item) || item.estado !== 'PENDIENTE'
    let nuevo = item
    if (item.monto !== total) {
      if (registrado)
        avisos.push(`La factura de este servicio ya está registrada por ${pesos(item.monto)} y no se cambió. Revísala en Facturación mensual.`)
      else if (item.monto_editado && item.monto > 0)
        avisos.push(`En Facturación mensual este servicio tiene ${pesos(item.monto)} ingresado a mano y no se cambió.`)
      else nuevo = { ...nuevo, monto: total, monto_editado: false }
    }
    // Si cambió la fecha de la última cuota, el mes de facturación la sigue (solo si aún no se factura).
    if (tipo === FACTURA_EN_ULTIMA_CUOTA && (item.anio !== anio || item.mes !== mes)) {
      if (registrado) avisos.push(`La factura de este servicio ya está registrada en ${MESES[item.mes - 1]} ${item.anio} y no se movió.`)
      else nuevo = { ...nuevo, anio, mes }
    }
    if (nuevo !== item) await repo.guardar('facturacion_items', [nuevo])
  }
  return avisos
}

/**
 * Pagos que se quitan junto con un servicio: solo los dirigidos a su concepto
 * (p. ej. «Declaración de renta»), en la parte aplicada a sus cuotas. Los pagos
 * «Pago todo» son dinero recibido del cliente para cualquier cobro: se conservan
 * completos y se aplican a los demás cobros pendientes.
 */
function pagosQueSeQuitan(datos: Datos, s: Servicio) {
  const concepto = conceptoDeServicio(s.tipo)
  const borrar: string[] = []
  const rebajar: Pago[] = []
  let total = 0
  let pagoTodo = 0
  for (const [pagoId, monto] of pagosDeServicio(datos, s)) {
    const pago = datos.pagos.find((p) => p.id === pagoId)
    if (!pago) continue
    if (pago.concepto_destino !== concepto) {
      pagoTodo += monto
      continue
    }
    total += monto
    if (pago.monto - monto <= 0) borrar.push(pagoId)
    else rebajar.push({ ...pago, monto: pago.monto - monto })
  }
  return { borrar, rebajar, total, pagoTodo }
}

/** Lo que se borra junto con un servicio; sirve para la ventana de confirmación. */
export function impactoEliminarServicio(datos: Datos, servicioId: string) {
  const s = datos.servicios.find((x) => x.id === servicioId)
  const item = datos.facturacion_items.find((f) => f.servicio_id === servicioId)
  const pagos = s ? pagosQueSeQuitan(datos, s) : { total: 0, pagoTodo: 0 }
  return {
    cuotas: datos.servicio_cuotas.filter((c) => c.servicio_id === servicioId).length,
    /** Pagos dirigidos al servicio que se borran o rebajan. */
    pagado: pagos.total,
    /** Parte cubierta con «Pago todo»: se conserva y pasa a otros cobros. */
    pagoTodo: pagos.pagoTodo,
    factura: item && estaFacturado(item) ? item.numero_factura || item.factura_reemplazo || item.numero_nota_credito : '',
  }
}

/**
 * Elimina un servicio con todo lo suyo: cuotas, su registro en Facturación y la
 * parte de los pagos dirigidos a su concepto que se aplicó a sus cuotas (un pago
 * que solo cubría este servicio se borra; uno compartido se rebaja). Descuenta
 * sus cuotas de la obligación mensual. Los demás servicios, cobros y pagos del
 * cliente no cambian. No anula una factura ya emitida ante el SII.
 */
export async function eliminarServicio(datos: Datos, servicioId: string) {
  const s = datos.servicios.find((x) => x.id === servicioId)
  if (!s) return
  const items = datos.facturacion_items.filter((f) => f.servicio_id === servicioId)
  const cuotas = datos.servicio_cuotas.filter((c) => c.servicio_id === servicioId)
  const { borrar: pagosBorrados, rebajar: pagosRebajados } = pagosQueSeQuitan(datos, s)

  await repo.eliminar('pagos', pagosBorrados)
  await repo.guardar('pagos', pagosRebajados)
  await repo.eliminar('facturacion_items', items.map((f) => f.id))
  await repo.eliminar('servicio_cuotas', cuotas.map((c) => c.id))
  await repo.eliminar('servicios', [servicioId])
  await sincronizarCargos(
    datos,
    s.empresa_id,
    conceptoDeServicio(s.tipo),
    cuotas,
    datos.servicio_cuotas.filter((c) => c.servicio_id !== servicioId),
    datos.servicios.filter((x) => x.id !== servicioId),
  )
}
