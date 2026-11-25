/** Tipos de las tablas. Los nombres coinciden con las columnas de supabase/migrations. */

export const REGIMENES = {
  '14a': '14 A — Régimen general',
  '14d3': '14 D N.º 3 — Pro Pyme General',
  '14d8': '14 D N.º 8 — Pro Pyme Transparente',
  renta_presunta: 'Renta presunta',
  otro: 'Otro / Sin clasificar',
} as const
export type Regimen = keyof typeof REGIMENES

export const SITUACIONES_IVA = {
  afecta: 'Afecta',
  exenta: 'Exenta',
  mixta: 'Mixta',
} as const
export type SituacionIva = keyof typeof SITUACIONES_IVA

/** Estado del cobro al cliente. El F29 se controla aparte (ver ESTADOS_F29). */
export const ESTADOS_OBLIGACION = {
  no_enviado: 'No enviado',
  enviado: 'Enviado',
  pagado: 'Pagado',
} as const
export type EstadoObligacion = keyof typeof ESTADOS_OBLIGACION

/** Estado de la declaración F29 del período, independiente del cobro. */
export const ESTADOS_F29 = {
  pendiente: 'Pendiente',
  enviado: 'Enviado',
  no_corresponde: 'No corresponde',
} as const
export type EstadoF29 = keyof typeof ESTADOS_F29

export const ESTADOS_SERVICIO = {
  pendiente: 'Pendiente',
  en_proceso: 'En proceso',
  completado: 'Completado',
} as const
export type EstadoServicio = keyof typeof ESTADOS_SERVICIO

/** Tasa de PPM propuesta para una empresa nueva, igual a la del sistema original. */
export const TASA_PPM_INICIAL = 0.3

export interface Empresa {
  id: string
  rut: string
  razon_social: string
  regimen: Regimen
  iva: SituacionIva
  honorario_mensual: number
  /** Tasa de PPM en porcentaje (0,3 = 0,3 %). Se propone en cada Proyección F29. */
  tasa_ppm: number
  activa: boolean
  fecha_ingreso: string | null
  telefono: string
  contacto: string
  correo: string
  comuna: string
  maquina_pago: string
  notas: string
  creado_en: string
}

/** Registro mensual de una empresa. `estado` es el elegido a mano; ver `estadoEfectivo`. */
export interface Obligacion {
  id: string
  empresa_id: string
  anio: number
  mes: number
  /** Estado del cobro, elegido a mano; ver `estadoEfectivo`. */
  estado: EstadoObligacion
  f29_estado: EstadoF29
  f29_fecha: string | null
  f29_notas: string
}

export interface Cargo {
  id: string
  obligacion_id: string
  concepto: string
  monto: number
  orden: number
  /** Fecha ISO (aaaa-mm-dd) que se muestra en el mensaje al cliente. */
  vencimiento: string | null
  nota: string
  /** Solo Cobranza: a qué corresponde el cobro. Se muestra en mensajes y reportes. */
  detalle: string
  /** Parte del monto que viene de cuotas de servicios; el resto se digitó a mano. */
  monto_servicios: number
}

export interface Pago {
  id: string
  empresa_id: string
  /** Período desde el que se registró el pago. */
  anio: number
  mes: number
  fecha: string
  monto: number
  glosa: string
  /** Un concepto, o "PAGO TODO". */
  concepto_destino: string
  creado_en: string
}

export interface Convenio {
  id: string
  empresa_id: string
  descripcion: string
  cuota: number
  cuotas_total: number
  anio_inicio: number
  mes_inicio: number
  finalizado: boolean
}

export const ESTADOS_TAREA = {
  pendiente: 'Pendiente',
  en_proceso: 'En proceso',
  completado: 'Completado',
  no_corresponde: 'No corresponde',
} as const
export type EstadoTarea = keyof typeof ESTADOS_TAREA

export interface Servicio {
  id: string
  empresa_id: string
  tipo: string
  /** Fecha de registro; define el mes del registro en Facturación. */
  fecha: string
  estado: EstadoServicio
  /** Observaciones. */
  notas: string
  /** Valor total, que se factura una sola vez. */
  valor_total: number
  /** Estado de cada tarea del checklist, por nombre de tarea. */
  checklist: Record<string, EstadoTarea>
  creado_en: string
}

/** Cuota de un servicio. Se traspasa a la obligación mensual del mes que corresponde. */
export interface ServicioCuota {
  id: string
  servicio_id: string
  numero: number
  anio: number
  mes: number
  monto: number
  vencimiento: string | null
}

export const ESTADOS_FACTURA = ['PENDIENTE', 'EMITIDA', 'ANULADA / NC', 'REEMPLAZADA'] as const

export interface FacturacionItem {
  id: string
  anio: number
  mes: number
  tipo: 'mensual' | 'otro'
  empresa_id: string | null
  nombre: string
  rut: string
  monto: number
  /** El monto se cambió a mano para este período y ya no sigue al honorario de la empresa. */
  monto_editado: boolean
  glosa: string
  numero_factura: string
  fecha_factura: string | null
  estado: string
  factura_anulada: string
  numero_nota_credito: string
  factura_reemplazo: string
  notas: string
  /** Servicio que originó el pendiente; evita duplicados. */
  servicio_id: string | null
  creado_en: string
}

/** Total declarado en el SII para cuadrar la facturación del mes. */
export interface FacturacionPeriodo {
  id: string
  anio: number
  mes: number
  total_sii: number
}

/** Nota con fecha que aparece en Inicio. Puede estar asociada a una empresa. */
export interface Recordatorio {
  id: string
  texto: string
  fecha: string
  empresa_id: string | null
  hecho: boolean
  creado_en: string
}

export const ESTADOS_BALANCE =['SIN INICIAR', 'EN PROCESO', 'LISTO'] as const
export type EstadoBalance = (typeof ESTADOS_BALANCE)[number]

export interface SeccionBalance {
  monto: number
  notas: string
  revisado: boolean
}

export interface ContenidoBalance {
  /** Por concepto del checklist: gastos, arriendos, honorarios, remuneraciones. */
  secciones: Record<string, SeccionBalance>
  informacion: string
  notas: string
  partidas: { concepto: string; monto: number }[]
}

/** Papel de trabajo de una empresa para un año tributario. Independiente de los cobros. */
export interface Balance {
  id: string
  empresa_id: string
  anio_tributario: number
  checklist: Record<string, 'SI' | 'NO'>
  estado: EstadoBalance
  contenido: ContenidoBalance
  utilidad_estimada: number | null
  actualizado_en: string
}

export interface Tablas {
  empresas: Empresa
  obligaciones: Obligacion
  cargos: Cargo
  pagos: Pago
  convenios: Convenio
  servicios: Servicio
  servicio_cuotas: ServicioCuota
  facturacion_items: FacturacionItem
  facturacion_periodos: FacturacionPeriodo
  balances: Balance
  recordatorios: Recordatorio
}
export type Tabla = keyof Tablas
export const TABLAS: Tabla[] = [
  'empresas',
  'obligaciones',
  'cargos',
  'pagos',
  'convenios',
  'servicios',
  'servicio_cuotas',
  'facturacion_items',
  'facturacion_periodos',
  'balances',
  'recordatorios',
]

export type Datos = { [T in Tabla]: Tablas[T][] }
