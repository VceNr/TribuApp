import { describe, expect, it } from 'vitest'
import type { Cargo, Datos, Empresa, Obligacion } from '../../types/datos'
import { lineasDeEmpresa } from '../obligaciones/calculos'
import { agendaDeVencimientos, diasHasta, fechaLarga, recordatoriosPendientes, resumenInicio, saludo, totalPorFacturar, urgencia, vencimientos } from './calculos'

// Datos ficticios.
const HOY = '2026-11-15'
const ACTUAL = { anio: 2026, mes: 11 }
const empresa = (id: string, extra: Partial<Empresa> = {}): Empresa => ({
  id,
  rut: '',
  razon_social: `Empresa ${id}`,
  regimen: 'otro',
  iva: 'afecta',
  honorario_mensual: 80000,
  tasa_ppm: 0.3,
  activa: true,
  fecha_ingreso: '2026-01-01',
  telefono: '',
  contacto: '',
  correo: '',
  comuna: '',
  maquina_pago: '',
  notas: '',
  creado_en: '',
  ...extra,
})
const ob = (id: string, empresa_id: string, estado: Obligacion['estado'] = 'enviado'): Obligacion => ({
  id,
  empresa_id,
  anio: 2026,
  mes: 11,
  estado,
  f29_estado: 'pendiente',
  f29_fecha: null,
  f29_notas: '',
})
const cargo = (id: string, obligacion_id: string, concepto: string, monto: number, vencimiento: string | null): Cargo => ({
  id,
  obligacion_id,
  concepto,
  monto,
  orden: 0,
  vencimiento,
  nota: '',
  detalle: '',
  monto_servicios: 0,
})

const datos: Datos = {
  empresas: [empresa('a'), empresa('b'), empresa('c', { activa: false })],
  obligaciones: [ob('oa', 'a'), ob('ob', 'b', 'no_enviado'), ob('oc', 'c')],
  cargos: [
    cargo('1', 'oa', 'IMPUESTOS', 200000, '2026-11-20'),
    cargo('2', 'oa', 'COTIZACIONES', 50000, '2026-11-12'),
    cargo('3', 'oa', 'HONORARIOS', 80000, null),
    cargo('4', 'ob', 'IMPUESTOS', 90000, '2026-12-20'),
    cargo('5', 'oc', 'IMPUESTOS', 70000, '2026-11-10'),
  ],
  pagos: [],
  convenios: [],
  servicios: [],
  servicio_cuotas: [],
  facturacion_items: [
    { id: 'f1', anio: 2026, mes: 11, tipo: 'otro', empresa_id: 'a', nombre: 'Empresa a', rut: '', monto: 0, monto_editado: false, glosa: 'FORMALIZACIÓN', numero_factura: '', fecha_factura: null, estado: 'PENDIENTE', factura_anulada: '', numero_nota_credito: '', factura_reemplazo: '', notas: '', servicio_id: 's1', creado_en: '' },
    { id: 'f2', anio: 2026, mes: 11, tipo: 'otro', empresa_id: 'b', nombre: 'Empresa b', rut: '', monto: 150000, monto_editado: true, glosa: 'MODIFICACIÓN', numero_factura: '', fecha_factura: null, estado: 'PENDIENTE', factura_anulada: '', numero_nota_credito: '', factura_reemplazo: '', notas: '', servicio_id: 's2', creado_en: '' },
  ],
  facturacion_periodos: [],
  balances: [{ id: 'b1', empresa_id: 'a', anio_tributario: 2027, checklist: {}, estado: 'EN PROCESO', contenido: { secciones: {}, informacion: '', notas: '', partidas: [] }, utilidad_estimada: null, actualizado_en: '' }],
  recordatorios: [
    { id: 'r1', texto: 'Llamar al contador', fecha: '2026-11-10', empresa_id: 'a', hecho: false, creado_en: '' },
    { id: 'r2', texto: 'Ya hecho', fecha: '2026-11-16', empresa_id: null, hecho: true, creado_en: '' },
    { id: 'r3', texto: 'Muy lejano', fecha: '2027-03-01', empresa_id: null, hecho: false, creado_en: '' },
  ],
}
const lineas = new Map(datos.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, datos)]))

describe('fechas', () => {
  it('cuenta días de calendario y clasifica la urgencia', () => {
    expect(diasHasta('2026-11-20', HOY)).toBe(5)
    expect(diasHasta('2026-11-10', HOY)).toBe(-5)
    expect(diasHasta('2026-12-01', HOY)).toBe(16)
    expect([urgencia(-1), urgencia(0), urgencia(7), urgencia(8)]).toEqual(['vencido', 'hoy', 'pronto', 'vigente'])
  })
})

describe('vencimientos', () => {
  const v = vencimientos(datos, lineas, HOY)

  it('solo cargos con fecha, con saldo y de empresas activas, ordenados por fecha', () => {
    expect(v.map((x) => [x.concepto, x.fecha, x.estado])).toEqual([
      ['COTIZACIONES', '2026-11-12', 'vencido'],
      ['IMPUESTOS', '2026-11-20', 'pronto'],
    ])
  })

  it('deja fuera lo que vence más allá del horizonte', () => {
    expect(vencimientos(datos, lineas, HOY, 60).map((x) => x.fecha)).toContain('2026-12-20')
  })

  it('un cargo pagado desaparece', () => {
    const conPago = new Map(lineas)
    const d = { ...datos, pagos: [{ id: 'p', empresa_id: 'a', anio: 2026, mes: 11, fecha: '2026-11-13', monto: 330000, glosa: '', concepto_destino: 'PAGO TODO', creado_en: '' }] }
    conPago.set('a', lineasDeEmpresa('a', d))
    expect(vencimientos(d, conPago, HOY)).toEqual([])
  })
})

describe('recordatorios', () => {
  it('muestra los pendientes dentro del horizonte, con su empresa', () => {
    const r = recordatoriosPendientes(datos, HOY)
    expect(r.map((x) => [x.id, x.empresa?.razon_social ?? null, x.estado])).toEqual([['r1', 'Empresa a', 'vencido']])
  })
})

describe('resumen', () => {
  const r = resumenInicio(datos, lineas, ACTUAL, HOY)

  it('cuenta empresas activas, obligaciones sin enviar y atrasos', () => {
    expect(r.empresas).toBe(2)
    expect(r.sinEnviar.map((e) => e.id)).toEqual(['b'])
    expect(r.atrasados).toHaveLength(1)
  })

  it('lista los checklist de balance incompletos del año tributario siguiente', () => {
    expect(r.anioTributario).toBe(2027)
    // La empresa a tiene ficha de balance pero su checklist está vacío.
    expect(r.checklistPendiente.map((e) => e.id)).toEqual(['a', 'b'])
  })

  it('cuenta los servicios que aún no tienen factura, tengan o no monto', () => {
    expect(r.porFacturar.map((f) => f.id)).toEqual(['f1', 'f2'])
  })

  it('suma la deuda acumulada', () => {
    expect(r.deuda).toBe(200000 + 50000 + 80000 + 90000)
  })
})

describe('agenda de Inicio', () => {
  it('saluda según la hora de Chile', () => {
    // Chile continental en noviembre: UTC−3.
    expect(saludo(new Date('2026-11-25T12:00:00Z'))).toBe('¡Buen día!')
    expect(saludo(new Date('2026-11-25T18:00:00Z'))).toBe('¡Buenas tardes!')
    expect(saludo(new Date('2026-11-26T01:30:00Z'))).toBe('¡Buenas noches!')
  })

  it('escribe la fecha completa en español', () => {
    expect(fechaLarga(new Date('2026-11-25T15:00:00Z'))).toBe('Miércoles, 25 de noviembre de 2026')
  })

  it('separa atrasados, para hoy y próximos', () => {
    const conHoy = { ...datos, cargos: [...datos.cargos, cargo('6', 'oa', 'RETENCION BOLETAS', 10000, HOY)] }
    const l = new Map(conHoy.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, conHoy)]))
    const a = agendaDeVencimientos(vencimientos(conHoy, l, HOY))
    expect([a.atrasados.length, a.hoy.length, a.proximos.length]).toEqual([1, 1, 1])
    expect(a.atrasados[0].dias).toBe(-3)
  })

  it('el total por facturar no suma los servicios sin monto', () => {
    expect(totalPorFacturar(datos.facturacion_items)).toEqual({ total: 150000, sinMonto: 1 })
  })
})
