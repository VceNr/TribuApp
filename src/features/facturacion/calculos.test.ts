import { describe, expect, it } from 'vitest'
import type { Datos, Empresa } from '../../types/datos'
import { buscarFacturas, filasDelPeriodo, glosaMensual, nuevoItem, periodoDeEmision, totalValido } from './calculos'

// Datos ficticios.
const empresa = (id: string, razon_social: string, extra: Partial<Empresa> = {}): Empresa => ({
  id,
  rut: '11111111-1',
  razon_social,
  regimen: 'otro',
  iva: 'afecta',
  honorario_mensual: 80000,
  tasa_ppm: 0.3,
  activa: true,
  fecha_ingreso: null,
  telefono: '',
  contacto: '',
  correo: '',
  comuna: '',
  maquina_pago: '',
  notas: '',
  creado_en: '',
  ...extra,
})
const base = (extra: Partial<Datos> = {}): Datos => ({
  empresas: [empresa('a', 'Alfa Ficticia'), empresa('b', 'Beta Ficticia')],
  obligaciones: [],
  cargos: [],
  pagos: [],
  convenios: [],
  servicios: [],
  servicio_cuotas: [],
  facturacion_items: [],
  facturacion_periodos: [],
  balances: [],
  recordatorios: [],
  ...extra,
})
const NOV = { anio: 2026, mes: 11 }
const item = (extra: Partial<ReturnType<typeof nuevoItem>> = {}) =>
  nuevoItem({ id: 'i1', anio: 2026, mes: 11, tipo: 'mensual', empresa_id: 'a', nombre: 'Alfa Antigua', monto: 50000, ...extra })

describe('glosa mensual', () => {
  it('usa el mes anterior y cruza de año en enero', () => {
    expect(glosaMensual(NOV)).toBe('SERV. MENSUALES OCT 2026')
    expect(glosaMensual({ anio: 2027, mes: 1 })).toBe('SERV. MENSUALES DIC 2026')
  })
})

describe('filas del período', () => {
  it('incluye sola a cada empresa activa, con su honorario y sin guardar nada', () => {
    const { mensuales } = filasDelPeriodo(base(), NOV, NOV)
    expect(mensuales.map((f) => [f.nombre, f.monto, f.id, f.estado])).toEqual([
      ['Alfa Ficticia', 80000, '', 'PENDIENTE'],
      ['Beta Ficticia', 80000, '', 'PENDIENTE'],
    ])
  })

  it('prefiere el honorario registrado en la obligación del mes', () => {
    const d = base({
      obligaciones: [{ id: 'o', empresa_id: 'a', anio: 2026, mes: 11, estado: 'enviado', f29_estado: 'pendiente', f29_fecha: null, f29_notas: '' }],
      cargos: [{ id: 'c', obligacion_id: 'o', concepto: 'HONORARIOS', monto: 95000, orden: 0, vencimiento: null, nota: '', detalle: '', monto_servicios: 0 }],
    })
    expect(filasDelPeriodo(d, NOV, NOV).mensuales[0].monto).toBe(95000)
  })

  it('con la fecha real de emisión, un servicio pasa al mes de esa fecha (cualquier año)', () => {
    const otro = { tipo: 'otro' as const, anio: 2026, mes: 11 }
    expect(periodoDeEmision({ ...otro, fecha_factura: '2026-08-15' })).toEqual({ anio: 2026, mes: 8 })
    expect(periodoDeEmision({ ...otro, fecha_factura: '2025-12-03' })).toEqual({ anio: 2025, mes: 12 })
    // Ya está en su mes, sin fecha, o es una fila de honorarios mensuales: no se mueve.
    expect(periodoDeEmision({ ...otro, fecha_factura: '2026-11-02' })).toBeNull()
    expect(periodoDeEmision({ ...otro, fecha_factura: null })).toBeNull()
    expect(periodoDeEmision({ ...otro, tipo: 'mensual', fecha_factura: '2026-08-15' })).toBeNull()
  })

  it('un honorario dejado en $0 en la obligación no genera fila de facturación', () => {
    const d = base({
      obligaciones: [{ id: 'o', empresa_id: 'a', anio: 2026, mes: 11, estado: 'enviado', f29_estado: 'pendiente', f29_fecha: null, f29_notas: '' }],
      cargos: [{ id: 'c', obligacion_id: 'o', concepto: 'HONORARIOS', monto: 0, orden: 0, vencimiento: null, nota: '', detalle: '', monto_servicios: 0 }],
    })
    expect(filasDelPeriodo(d, NOV, NOV).mensuales.map((f) => f.empresa_id)).toEqual(['b'])
  })

  it('no muestra empresas archivadas ni las que ingresaron después del período', () => {
    const d = base({
      empresas: [empresa('a', 'Alfa', { activa: false }), empresa('b', 'Beta', { fecha_ingreso: '2026-12-01' })],
    })
    expect(filasDelPeriodo(d, NOV, NOV).mensuales).toEqual([])
  })

  it('una fila pendiente sigue a la empresa; con monto manual o factura queda congelada', () => {
    const fila = (extra = {}) =>
      filasDelPeriodo(base({ facturacion_items: [item(extra)] }), NOV, NOV).mensuales.find((f) => f.empresa_id === 'a')!
    expect([fila().nombre, fila().monto]).toEqual(['Alfa Ficticia', 80000])
    expect(fila({ monto_editado: true }).monto).toBe(50000)
    expect(fila({ numero_factura: '25' }).nombre).toBe('Alfa Antigua')
  })

  it('los períodos pasados conservan lo guardado', () => {
    const d = base({ facturacion_items: [item({ mes: 10 })] })
    const fila = filasDelPeriodo(d, { anio: 2026, mes: 10 }, NOV).mensuales.find((f) => f.empresa_id === 'a')!
    expect([fila.nombre, fila.monto]).toEqual(['Alfa Antigua', 50000])
  })
})

describe('totales y búsqueda', () => {
  it('las facturas anuladas por nota de crédito no suman', () => {
    expect(totalValido([item(), item({ estado: 'ANULADA / NC', monto: 99999 }), item({ estado: 'EMITIDA', monto: 1000 })])).toBe(51000)
  })

  it('busca por número de factura, nota de crédito o nombre', () => {
    const d = base({ facturacion_items: [item({ numero_factura: '1234' }), item({ id: 'i2', mes: 10, numero_nota_credito: '77' })] })
    expect(buscarFacturas(d, '1234').map((f) => f.id)).toEqual(['i1'])
    expect(buscarFacturas(d, '77').map((f) => f.id)).toEqual(['i2'])
    expect(buscarFacturas(d, 'alfa').map((f) => f.id)).toEqual(['i1', 'i2'])
    expect(buscarFacturas(d, '  ')).toEqual([])
  })
})
