import { describe, expect, it } from 'vitest'
import type { Cargo, Datos, Empresa, Obligacion, Pago } from '../../types/datos'
import { lineasDeEmpresa } from '../obligaciones/calculos'
import { ingresosDelMes, proyeccionAnual } from './calculos'

// Datos ficticios. Mes actual: noviembre 2026.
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
  creado_en: '2026-01-01T00:00:00Z',
  ...extra,
})
const ob = (id: string, empresa_id: string, anio: number, mes: number): Obligacion => ({
  id,
  empresa_id,
  anio,
  mes,
  estado: 'enviado',
  f29_estado: 'pendiente',
  f29_fecha: null,
  f29_notas: '',
})
const cargo = (id: string, obligacion_id: string, concepto: string, monto: number, monto_servicios = 0): Cargo => ({
  id,
  obligacion_id,
  concepto,
  monto,
  orden: 0,
  vencimiento: null,
  nota: '',
  detalle: '',
  monto_servicios,
})
const pago = (empresa_id: string, monto: number, concepto_destino = 'PAGO TODO'): Pago => ({
  id: `p-${empresa_id}-${monto}`,
  empresa_id,
  anio: 2026,
  mes: 10,
  fecha: '2026-10-15',
  monto,
  glosa: '',
  concepto_destino,
  creado_en: '',
})

const datos: Datos = {
  empresas: [empresa('a'), empresa('b'), empresa('c', { activa: false }), empresa('d', { fecha_ingreso: '2026-12-01' })],
  obligaciones: [ob('oa10', 'a', 2026, 10), ob('ob10', 'b', 2026, 10), ob('oa12', 'a', 2026, 12), ob('oa01', 'a', 2027, 1)],
  cargos: [
    cargo('1', 'oa10', 'HONORARIOS', 80000),
    cargo('2', 'oa10', 'IMPUESTOS', 200000),
    cargo('3', 'oa10', 'FORMALIZACION', 20000, 20000),
    cargo('4', 'oa10', 'COTIZACIONES', 50000),
    cargo('5', 'ob10', 'HONORARIOS', 60000),
    cargo('6', 'ob10', 'CONVENIO', 40000),
    cargo('7', 'ob10', 'REGULARIZACION', 30000),
    cargo('8', 'ob10', 'POSTERGACION', 90000),
    cargo('9', 'ob10', 'COBRANZA', 10000),
    // Cuotas futuras de un servicio, ya traspasadas a la obligación de su mes.
    cargo('10', 'oa12', 'FORMALIZACION', 20000, 20000),
    cargo('11', 'oa01', 'FORMALIZACION', 20000, 20000),
    cargo('12', 'oa01', 'DECLARACION DE RENTA', 45000, 45000),
  ],
  pagos: [pago('a', 100000), pago('b', 60000, 'HONORARIOS')],
  convenios: [],
  servicios: [],
  servicio_cuotas: [],
  facturacion_items: [],
  facturacion_periodos: [],
  balances: [],
  recordatorios: [],
}
const lineas = new Map(datos.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, datos)]))
const NOV = { anio: 2026, mes: 11 }
const total = (r: ReturnType<typeof ingresosDelMes>) => Object.values(r).reduce((s, m) => s + m.total, 0)

describe('qué cuenta como ingreso de TRIBUTEK', () => {
  const oct = ingresosDelMes(datos, lineas, { anio: 2026, mes: 10 }, NOV)

  it('suma honorarios, cuotas de servicios, regularización y cobranza', () => {
    expect(oct.HONORARIOS.total).toBe(80000 + 60000)
    expect(oct.FORMALIZACION.total).toBe(20000)
    expect(oct.REGULARIZACION.total).toBe(30000)
    expect(oct.COBRANZA.total).toBe(10000)
  })

  it('no considera impuestos, cotizaciones, convenios ni postergaciones', () => {
    expect(total(oct)).toBe(80000 + 60000 + 20000 + 30000 + 10000)
    expect(Object.keys(oct)).not.toContain('IMPUESTOS')
  })

  it('separa lo recibido de lo pendiente según los pagos aplicados', () => {
    // Empresa a: $100.000 pagan honorarios (80.000) y 20.000 de impuestos, no la formalización.
    expect(oct.HONORARIOS).toMatchObject({ recibido: 140000, pendiente: 0, proyectado: 0 })
    expect(oct.FORMALIZACION).toMatchObject({ recibido: 0, pendiente: 20000 })
  })

  it('un mes pasado sin registro no se proyecta', () => {
    expect(total(ingresosDelMes(datos, lineas, { anio: 2026, mes: 9 }, NOV))).toBe(0)
  })
})

describe('proyección de meses futuros', () => {
  it('proyecta honorarios de empresas activas sin honorarios registrados en el mes', () => {
    const nov = ingresosDelMes(datos, lineas, NOV, NOV)
    // a y b: activas desde enero. c está archivada; d ingresa en diciembre.
    expect(nov.HONORARIOS).toMatchObject({ total: 160000, proyectado: 160000, recibido: 0, pendiente: 0 })
  })

  it('suma la cuota futura y además proyecta el honorario, sin duplicar', () => {
    const dic = ingresosDelMes(datos, lineas, { anio: 2026, mes: 12 }, NOV)
    // Diciembre: a tiene registrada solo una cuota de formalización, no honorarios.
    expect(dic.FORMALIZACION).toMatchObject({ total: 20000, pendiente: 20000 })
    expect(dic.HONORARIOS.proyectado).toBe(80000 * 3) // a, b y d (que ingresa ese mes)
  })

  it('un honorario ya registrado reemplaza al proyectado', () => {
    const conHonorario = { ...datos, cargos: [...datos.cargos, cargo('13', 'oa12', 'HONORARIOS', 95000)] }
    const l = new Map(conHonorario.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, conHonorario)]))
    const dic = ingresosDelMes(conHonorario, l, { anio: 2026, mes: 12 }, NOV)
    expect(dic.HONORARIOS).toMatchObject({ total: 95000 + 80000 * 2, pendiente: 95000, proyectado: 80000 * 2 })
  })

  it('las cuotas del año siguiente aparecen en su mes', () => {
    const ene = ingresosDelMes(datos, lineas, { anio: 2027, mes: 1 }, NOV)
    expect(ene.FORMALIZACION.total).toBe(20000)
    expect(ene['DECLARACION DE RENTA'].total).toBe(45000)
  })
})

describe('resumen anual', () => {
  const r = proyeccionAnual(datos, lineas, 2026, NOV)

  it('muestra solo los conceptos con montos, en el orden acordado', () => {
    expect(r.conceptos.map((c) => c.concepto)).toEqual(['HONORARIOS', 'FORMALIZACION', 'REGULARIZACION', 'COBRANZA'])
  })

  it('el total anual cuadra con la suma de los meses y sus partes', () => {
    const oct = 80000 + 60000 + 20000 + 30000 + 10000
    const nov = 160000
    const dic = 20000 + 240000
    expect(r.total.total).toBe(oct + nov + dic)
    expect(r.total.recibido + r.total.pendiente + r.total.proyectado).toBe(r.total.total)
    expect(r.meses[10].total.total).toBe(nov)
  })
})
