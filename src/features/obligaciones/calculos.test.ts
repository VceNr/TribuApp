import { describe, expect, it } from 'vitest'
import type { Cargo, Convenio, Obligacion, Pago } from '../../types/datos'
import {
  cuotaDeConvenio,
  estadoEfectivo,
  etiquetaConcepto,
  lineasDeDeuda,
  lineasDeEmpresa,
  reporteAnual,
  resumenDelMes,
} from './calculos'
import { mensajeMensual, mensajePendientes } from './mensajes'

// Datos ficticios.
const E = 'empresa-1'
const ob = (id: string, mes: number, estado: Obligacion['estado'] = 'enviado'): Obligacion => ({
  id,
  empresa_id: E,
  anio: 2026,
  mes,
  estado,
  f29_estado: 'pendiente',
  f29_fecha: null,
  f29_notas: '',
})
const cargo = (id: string, obligacion_id: string, concepto: string, monto: number, orden: number): Cargo => ({
  id,
  obligacion_id,
  concepto,
  monto,
  orden,
  vencimiento: null,
  nota: '',
  detalle: '',
  monto_servicios: 0,
})
const pago = (id: string, fecha: string, monto: number, concepto_destino = 'PAGO TODO'): Pago => ({
  id,
  empresa_id: E,
  anio: 2026,
  mes: 11,
  fecha,
  monto,
  glosa: '',
  concepto_destino,
  creado_en: fecha,
})

const obligaciones = [ob('o10', 10), ob('o11', 11)]
const cargos = [
  cargo('c1', 'o10', 'HONORARIOS', 80000, 0),
  cargo('c2', 'o10', 'IMPUESTOS', 100000, 1),
  cargo('c3', 'o11', 'HONORARIOS', 80000, 0),
  cargo('c4', 'o11', 'IMPUESTOS', 50000, 1),
]
const saldos = (pagos: Pago[]) =>
  Object.fromEntries(lineasDeEmpresa(E, { obligaciones, cargos, pagos }).map((l) => [l.cargo.id, l.saldo]))

describe('reparto de pagos', () => {
  it('"Pago todo" salda desde la deuda más antigua', () => {
    expect(saldos([pago('p1', '2026-11-05', 200000)])).toEqual({ c1: 0, c2: 0, c3: 60000, c4: 50000 })
  })

  it('un pago dirigido solo cubre su concepto, del más antiguo al más nuevo', () => {
    expect(saldos([pago('p1', '2026-11-05', 120000, 'IMPUESTOS')])).toEqual({
      c1: 80000,
      c2: 0,
      c3: 80000,
      c4: 30000,
    })
  })

  it('aplica los pagos por orden de fecha', () => {
    const lineas = lineasDeEmpresa(E, {
      obligaciones,
      cargos,
      pagos: [pago('p2', '2026-11-10', 50000), pago('p1', '2026-11-01', 80000)],
    })
    expect(lineas.map((l) => l.pagado)).toEqual([80000, 50000, 0, 0])
  })

  it('ignora cargos y pagos de otras empresas', () => {
    const ajeno = { ...pago('px', '2026-11-01', 999999), empresa_id: 'otra' }
    expect(saldos([ajeno]).c1).toBe(80000)
  })
})

describe('estado del mes', () => {
  const p = { anio: 2026, mes: 10 }
  it('pasa a Pagado cuando el mes queda saldado y vuelve atrás si se elimina el pago', () => {
    const conPago = lineasDeEmpresa(E, { obligaciones, cargos, pagos: [pago('p1', '2026-11-05', 180000)] })
    expect(estadoEfectivo(obligaciones[0], resumenDelMes(conPago, p))).toBe('pagado')
    const sinPago = lineasDeEmpresa(E, { obligaciones, cargos, pagos: [] })
    expect(estadoEfectivo(obligaciones[0], resumenDelMes(sinPago, p))).toBe('enviado')
  })

  it('un mes sin registro es No enviado', () => {
    expect(estadoEfectivo(undefined, { total: 0, saldo: 0 })).toBe('no_enviado')
  })
})

describe('deuda acumulada', () => {
  it('excluye períodos futuros', () => {
    const lineas = lineasDeEmpresa(E, { obligaciones, cargos, pagos: [] })
    expect(lineasDeDeuda(lineas, { anio: 2026, mes: 10 }).map((l) => l.cargo.id)).toEqual(['c1', 'c2'])
  })
})

describe('convenios', () => {
  const c: Convenio = {
    id: 'k',
    empresa_id: E,
    descripcion: '',
    cuota: 40000,
    cuotas_total: 3,
    anio_inicio: 2026,
    mes_inicio: 11,
    finalizado: false,
  }
  it('numera las cuotas y cruza de año', () => {
    expect(cuotaDeConvenio(c, { anio: 2026, mes: 10 })).toBeNull()
    expect(cuotaDeConvenio(c, { anio: 2026, mes: 11 })).toBe(1)
    expect(cuotaDeConvenio(c, { anio: 2027, mes: 1 })).toBe(3)
  })
  it('deja de aparecer al terminar o al finalizarse', () => {
    expect(cuotaDeConvenio(c, { anio: 2027, mes: 2 })).toBeNull()
    expect(cuotaDeConvenio({ ...c, finalizado: true }, { anio: 2026, mes: 12 })).toBeNull()
  })
})

describe('reporte anual', () => {
  it('suma por concepto y mes, y parte en el primer mes con datos', () => {
    const lineas = lineasDeEmpresa(E, { obligaciones, cargos, pagos: [pago('p1', '2026-11-05', 100000)] })
    const r = reporteAnual(lineas, 2026)
    expect(r.primerMes).toBe(9)
    expect(r.filas.map((f) => f.nombre)).toEqual(['HONORARIOS', 'IMPUESTOS'])
    expect(r.totales[9]).toEqual({ monto: 180000, pagado: 100000, saldo: 80000 })
    expect(r.ganancias[9]).toBe(80000)
  })
})

describe('mensajes', () => {
  it('conserva el encabezado y escribe los conceptos con mayúscula inicial y tilde', () => {
    const m = mensajeMensual({ anio: 2026, mes: 11 }, [
      { concepto: 'FORMALIZACION', monto: 50000, vencimiento: null },
      { concepto: 'IMPUESTOS', monto: 150000, vencimiento: '2026-11-20' },
      { concepto: 'OTRO', monto: 0, vencimiento: null },
    ])
    expect(m).toContain('Le enviamos el detalle de sus obligaciones mensuales para el período de noviembre 2026:')
    expect(m).toContain('📋 *OBLIGACIÓN MENSUAL · NOVIEMBRE 2026*')
    expect(m).toContain('Por favor, revise los montos indicados. Si tiene alguna duda, puede contactarnos.\n\nSaludos cordiales ✨')
    expect(m).toContain('• *Formalización:* $50.000')
    expect(m).toContain('• *Impuestos mensuales:* $150.000\n   Vence: 20/11/2026')
    expect(m).toContain('💰 *TOTAL A PAGAR: $200.000*')
    expect(m).not.toContain('Otro')
  })

  it('cobros pendientes agrupa por concepto y detalla por período', () => {
    const lineas = lineasDeEmpresa(E, { obligaciones, cargos, pagos: [] })
    const m = mensajePendientes(lineasDeDeuda(lineas, { anio: 2026, mes: 11 }))
    expect(m).toContain('• *Honorarios mensuales:* $160.000')
    expect(m).toContain('• Octubre 2026 · Impuestos mensuales: $100.000')
    expect(m).toContain('💰 *SALDO PENDIENTE: $310.000*')
  })

  it('etiqueta conceptos fuera de la lista', () => {
    expect(etiquetaConcepto('ASESORIA')).toBe('Asesoria')
  })
})

describe('vencimientos predeterminados', () => {
  it('impuestos el 20, cotizaciones el 12 y servicios propios el 30 o el último día del mes', async () => {
    const { vencimientoSugerido } = await import('./calculos')
    const nov = { anio: 2026, mes: 11 }
    expect(['IMPUESTOS', 'COTIZACIONES', 'HONORARIOS', 'FORMALIZACION', 'DECLARACION DE RENTA', 'OTRO'].map((c) => vencimientoSugerido(c, nov))).toEqual([
      '2026-11-20',
      '2026-11-12',
      '2026-11-30',
      '2026-11-30',
      '2026-11-30',
      '2026-11-30',
    ])
    expect(vencimientoSugerido('HONORARIOS', { anio: 2027, mes: 2 })).toBe('2027-02-28')
    expect(vencimientoSugerido('HONORARIOS', { anio: 2028, mes: 2 })).toBe('2028-02-29')
    expect(vencimientoSugerido('CONVENIO', nov)).toBeNull()
  })
})
