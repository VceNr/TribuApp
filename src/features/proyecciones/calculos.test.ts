import { describe, expect, it } from 'vitest'
import type { Cargo, Datos, Empresa, Obligacion, Pago } from '../../types/datos'
import { lineasDeEmpresa } from '../obligaciones/calculos'
import { desglose, ingresosDelMes, original, proyeccionAnual, valorSegun, type Escenario, type Seleccion } from './calculos'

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

describe('desglose por cliente', () => {
  const conServicio: Datos = {
    ...datos,
    servicios: [{ id: 's1', empresa_id: 'a', tipo: 'Formalización', fecha: '2026-10-01', estado: 'pendiente', notas: '', valor_total: 60000, checklist: {}, creado_en: '' }],
    servicio_cuotas: [
      { id: 'c1', servicio_id: 's1', numero: 1, anio: 2026, mes: 10, monto: 20000, vencimiento: null },
      { id: 'c2', servicio_id: 's1', numero: 2, anio: 2026, mes: 12, monto: 20000, vencimiento: null },
      { id: 'c3', servicio_id: 's1', numero: 3, anio: 2027, mes: 1, monto: 20000, vencimiento: null },
    ],
  }
  const r = proyeccionAnual(conServicio, lineas, 2026, NOV)
  const suma = (s: Seleccion) => desglose(r.meses, s).reduce((t, x) => t + valorSegun(x, s.medida), 0)

  it('cada cifra de la tabla es exactamente la suma de su desglose', () => {
    for (const m of r.meses) {
      expect(suma({ concepto: null, mes: m.mes, medida: 'total' })).toBe(m.total.total)
      expect(suma({ concepto: null, mes: m.mes, medida: 'recibido' })).toBe(m.total.recibido)
      expect(suma({ concepto: null, mes: m.mes, medida: 'porRecibir' })).toBe(m.total.pendiente + m.total.proyectado)
      for (const c of r.conceptos) expect(suma({ concepto: c.concepto, mes: m.mes, medida: 'total' })).toBe(m.porConcepto[c.concepto].total)
    }
    for (const c of r.conceptos) expect(suma({ concepto: c.concepto, mes: null, medida: 'total' })).toBe(c.total.total)
    expect(suma({ concepto: null, mes: null, medida: 'total' })).toBe(r.total.total)
  })

  it('muestra solo las empresas del concepto y mes, con su número de cuota', () => {
    const d = desglose(r.meses, { concepto: 'FORMALIZACION', mes: 12, medida: 'total' })
    expect(d.map((x) => [x.nombre, x.total, x.detalle, x.estado])).toEqual([['Empresa a', 20000, 'Cuota 2 de 3', 'pendiente']])
  })

  it('distingue recibido, abono parcial, pendiente y proyectado', () => {
    const oct = r.meses[9].registros
    const estados = Object.fromEntries(oct.map((x) => [`${x.nombre} ${x.concepto}`, x.estado]))
    expect(estados['Empresa a HONORARIOS']).toBe('recibido')
    expect(estados['Empresa a FORMALIZACION']).toBe('pendiente')
    const nov = desglose(r.meses, { concepto: 'HONORARIOS', mes: 11, medida: 'total' })
    expect(nov.length).toBe(2)
    expect(nov.every((x) => x.estado === 'proyectado' && x.origen === 'proyectado')).toBe(true)
    // Pago dirigido de 85.000 sobre honorarios de 100.000: abono parcial.
    const parcial = { ...datos, pagos: [pago('a', 85000, 'HONORARIOS')], cargos: datos.cargos.map((c) => (c.id === '1' ? { ...c, monto: 100000 } : c)) }
    const lp = new Map(parcial.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, parcial)]))
    const reg = proyeccionAnual(parcial, lp, 2026, NOV).meses[9].registros.find((x) => x.id === '1')
    expect(reg).toMatchObject({ estado: 'parcial', recibido: 85000, pendiente: 15000 })
  })
})

describe('simulación', () => {
  const clientes: Escenario = { id: 'e1', tipo: 'clientes', referencia: '', cantidad: 5, desde: { anio: 2027, mes: 1 }, honorarios: [30000, 30000, 30000] }
  const servicio: Escenario = { id: 'e2', tipo: 'servicio', referencia: 'Campaña', concepto: 'MODIFICACION', cantidad: 2, valor: 100000, cuotas: 3, primera: { anio: 2026, mes: 11 } }
  const ajuste: Escenario = { id: 'e3', tipo: 'ajuste', referencia: '', sentido: 'aumento', monto: 5000, desde: { anio: 2026, mes: 12 } }

  it('sin escenarios, la proyección oficial no cambia', () => {
    expect(proyeccionAnual(datos, lineas, 2026, NOV, [])).toEqual(proyeccionAnual(datos, lineas, 2026, NOV))
  })

  it('5 clientes de $30.000 desde enero 2027 suman $150.000 mensuales desde ese mes', () => {
    const a2026 = proyeccionAnual(datos, lineas, 2026, NOV, [clientes])
    const a2027 = proyeccionAnual(datos, lineas, 2027, NOV, [clientes])
    expect(a2026.total.simulado).toBe(0)
    expect(a2027.meses.map((m) => m.total.simulado)).toEqual(Array(12).fill(150000))
    expect(a2027.meses[0].porConcepto.HONORARIOS.simulado).toBe(150000)
  })

  it('reparte las cuotas de servicios simulados, incluso al año siguiente', () => {
    const a = proyeccionAnual(datos, lineas, 2026, NOV, [servicio])
    const b = proyeccionAnual(datos, lineas, 2027, NOV, [servicio])
    // 100.000 en 3 cuotas: 33.333, 33.333 y 33.334; por 2 servicios.
    expect([a.meses[10].porConcepto.MODIFICACION.simulado, a.meses[11].porConcepto.MODIFICACION.simulado, b.meses[0].porConcepto.MODIFICACION.simulado]).toEqual([66666, 66666, 66668])
    expect(b.meses[1].total.simulado).toBe(0)
    expect(a.total.simulado + b.total.simulado).toBe(200000)
  })

  it('clientes nuevos: honorario promocional los dos primeros meses y normal desde el tercero, cruzando el año', () => {
    const promo: Escenario = { id: 'p', tipo: 'clientes', referencia: '', cantidad: 3, desde: { anio: 2026, mes: 12 }, honorarios: [15000, 15000, 30000] }
    const a = proyeccionAnual(datos, lineas, 2026, NOV, [promo])
    const b = proyeccionAnual(datos, lineas, 2027, NOV, [promo])
    expect(a.meses[10].total.simulado).toBe(0)
    expect([a.meses[11], b.meses[0], b.meses[1], b.meses[2], b.meses[3], b.meses[11]].map((m) => m.total.simulado)).toEqual([
      45000, 45000, 90000, 90000, 90000, 90000,
    ])
  })

  it('el ajuste en pesos se suma a cada cliente con honorarios desde su mes y sin término', () => {
    const a = proyeccionAnual(datos, lineas, 2026, NOV, [ajuste])
    const clientesDic = new Set(a.meses[11].registros.filter((r) => r.concepto === 'HONORARIOS' && r.origen !== 'simulado').map((r) => r.nombre)).size
    expect(a.meses[11].porConcepto.HONORARIOS.simulado).toBe(5000 * clientesDic)
    expect(a.meses[10].total.simulado).toBe(0)
    expect(proyeccionAnual(datos, lineas, 2027, NOV, [ajuste]).meses[11].total.simulado).toBe(5000 * clientesDic)
  })

  it('una rebaja nunca deja un honorario bajo $0', () => {
    const rebaja: Escenario = { id: 'r', tipo: 'ajuste', referencia: '', sentido: 'rebaja', monto: 10_000_000, desde: { anio: 2026, mes: 12 } }
    const dic = proyeccionAnual(datos, lineas, 2026, NOV, [rebaja]).meses[11]
    expect(dic.porConcepto.HONORARIOS.total).toBe(0)
    expect(dic.porConcepto.HONORARIOS.simulado).toBe(-original(dic.porConcepto.HONORARIOS))
  })

  it('lo simulado se separa de recibido, pendiente y proyectado, y el desglose lo identifica', () => {
    const a = proyeccionAnual(datos, lineas, 2026, NOV, [servicio, ajuste])
    const oficial = proyeccionAnual(datos, lineas, 2026, NOV)
    expect(a.total.recibido).toBe(oficial.total.recibido)
    expect(a.total.pendiente).toBe(oficial.total.pendiente)
    expect(a.total.proyectado).toBe(oficial.total.proyectado)
    expect(original(a.total)).toBe(oficial.total.total)
    const d = desglose(a.meses, { concepto: null, mes: 12, medida: 'total' })
    expect(d.filter((x) => x.origen === 'simulado').map((x) => x.estado)).toEqual(['simulado', 'simulado'])
    expect(a.meses[11].total.simulado).toBeGreaterThan(66666)
    expect(d.reduce((s, x) => s + x.total, 0)).toBe(a.meses[11].total.total)
    // "Por recibir" no incluye lo simulado.
    expect(desglose(a.meses, { concepto: null, mes: 12, medida: 'porRecibir' }).some((x) => x.origen === 'simulado')).toBe(false)
  })

  it('no modifica los datos oficiales', () => {
    const copia = JSON.stringify(datos)
    proyeccionAnual(datos, lineas, 2026, NOV, [clientes, servicio, ajuste])
    expect(JSON.stringify(datos)).toBe(copia)
  })
})
