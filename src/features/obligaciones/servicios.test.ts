import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Datos, Empresa, Tabla, Tablas } from '../../types/datos'
import { TABLAS } from '../../types/datos'

// Repositorio en memoria: las pruebas nunca tocan la base real.
const memoria = vi.hoisted(() => ({ tablas: {} as Record<string, { id: string }[]> }))
vi.mock('../../datos/repositorio', () => ({
  repo: {
    async listar(t: string) {
      return structuredClone(memoria.tablas[t] ?? [])
    },
    async guardar(t: string, filas: { id: string }[]) {
      const porId = new Map((memoria.tablas[t] ?? []).map((f) => [f.id, f]))
      for (const f of filas) porId.set(f.id, structuredClone(f))
      memoria.tablas[t] = [...porId.values()]
    },
    async eliminar(t: string, ids: string[]) {
      memoria.tablas[t] = (memoria.tablas[t] ?? []).filter((f) => !ids.includes(f.id))
    },
  },
}))

const { guardarF29, guardarMes, guardarServicio, eliminarServicio, registrarPago } = await import('./acciones')
const { avanceServicio, distribuirCuotas, estadoDeServicio, cuotasConPago } = await import('./servicios')
const { lineasDeEmpresa } = await import('./calculos')
const { mensajeMensual, mensajePendientes } = await import('./mensajes')

// Empresa ficticia.
const EMPRESA: Empresa = {
  id: 'emp',
  rut: '11111111-1',
  razon_social: 'Empresa Ficticia SpA',
  regimen: 'otro',
  iva: 'afecta',
  honorario_mensual: 50000,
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
}
const NOV = { anio: 2026, mes: 11 }

const leer = (): Datos =>
  Object.fromEntries(TABLAS.map((t) => [t, structuredClone(memoria.tablas[t] ?? [])])) as Datos
const tabla = <T extends Tabla>(t: T) => (memoria.tablas[t] ?? []) as unknown as Tablas[T][]
const cargoDe = (concepto: string, anio: number, mes: number) => {
  const ob = tabla('obligaciones').find((o) => o.anio === anio && o.mes === mes)
  return tabla('cargos').find((c) => c.obligacion_id === ob?.id && c.concepto === concepto)
}
const nuevo = (o: { total: number; cuotas: number; tipo?: string; primera?: { anio: number; mes: number } }) => ({
  empresa: EMPRESA,
  tipo: o.tipo ?? 'Formalización',
  fecha: '2026-11-10',
  estado: 'pendiente' as const,
  notas: '',
  checklist: {},
  valor_total: o.total,
  cuotas: distribuirCuotas({ total: o.total, cantidad: o.cuotas, primera: o.primera ?? NOV, diaVencimiento: 20 }),
})

beforeEach(() => {
  memoria.tablas = { empresas: [EMPRESA] }
})

describe('reparto en cuotas', () => {
  it('80.000 en 4 cuotas desde noviembre cruza al año siguiente', () => {
    const c = distribuirCuotas({ total: 80000, cantidad: 4, primera: NOV, diaVencimiento: 20 })
    expect(c.map((x) => [x.anio, x.mes, x.monto, x.vencimiento])).toEqual([
      [2026, 11, 20000, '2026-11-20'],
      [2026, 12, 20000, '2026-12-20'],
      [2027, 1, 20000, '2027-01-20'],
      [2027, 2, 20000, '2027-02-20'],
    ])
  })

  it('la diferencia por redondeo queda en la última cuota', () => {
    expect(distribuirCuotas({ total: 100000, cantidad: 3, primera: NOV, diaVencimiento: 31 }).map((x) => [x.monto, x.vencimiento])).toEqual([
      [33333, '2026-11-30'],
      [33333, '2026-12-31'],
      [33334, '2027-01-31'],
    ])
  })

  it('respeta las cuotas bloqueadas y reparte el saldo en las demás', () => {
    const bloqueada = { id: 'x', numero: 1, anio: 2026, mes: 11, monto: 20000, vencimiento: null, bloqueada: true }
    const c = distribuirCuotas({ total: 90000, cantidad: 3, primera: NOV, diaVencimiento: 20, bloqueadas: [bloqueada] })
    expect(c.map((x) => [x.numero, x.monto, x.bloqueada])).toEqual([
      [1, 20000, true],
      [2, 35000, false],
      [3, 35000, false],
    ])
  })
})

describe('checklist y avance', () => {
  it('excluye «No corresponde» del avance', () => {
    const s = {
      tipo: 'Modificación',
      estado: 'pendiente' as const,
      checklist: {
        'Confección de documentación': 'completado' as const,
        'Correo protocolizado': 'completado' as const,
        'Subir documentación a la plataforma': 'en_proceso' as const,
        'Firma notario': 'no_corresponde' as const,
      },
    }
    expect(avanceServicio(s)).toMatchObject({ completadas: 2, aplicables: 4, porcentaje: 50 })
    expect(estadoDeServicio(s)).toBe('en_proceso')
  })

  it('un servicio sin checklist conserva el estado elegido a mano', () => {
    expect(estadoDeServicio({ tipo: 'Término de giro', estado: 'completado', checklist: {} })).toBe('completado')
  })
})

describe('servicio ↔ obligación mensual ↔ facturación', () => {
  it('traspasa cada cuota a su mes y factura una sola vez el total', async () => {
    await guardarServicio(leer(), nuevo({ total: 80000, cuotas: 4 }))
    expect([cargoDe('FORMALIZACION', 2026, 11)?.monto, cargoDe('FORMALIZACION', 2027, 2)?.monto]).toEqual([20000, 20000])
    expect(tabla('facturacion_items').map((f) => [f.monto, f.glosa])).toEqual([[80000, 'FORMALIZACIÓN']])
  })

  it('guardar de nuevo o editar no duplica montos', async () => {
    await guardarServicio(leer(), nuevo({ total: 80000, cuotas: 4 }))
    const servicio = tabla('servicios')[0]
    const cuotas = cuotasConPago(leer(), servicio).map((c) => ({ ...c, bloqueada: false }))
    await guardarServicio(leer(), { ...nuevo({ total: 80000, cuotas: 4 }), id: servicio.id, cuotas })
    expect(cargoDe('FORMALIZACION', 2026, 11)?.monto).toBe(20000)
    // Cambiar a 2 cuotas reemplaza el reparto: no quedan montos sueltos.
    await guardarServicio(leer(), { ...nuevo({ total: 80000, cuotas: 2 }), id: servicio.id })
    expect([cargoDe('FORMALIZACION', 2026, 11)?.monto, cargoDe('FORMALIZACION', 2027, 1)?.monto]).toEqual([40000, 0])
    expect(tabla('facturacion_items')).toHaveLength(1)
    expect(tabla('servicio_cuotas')).toHaveLength(2)
  })

  it('conserva lo digitado a mano en la obligación y suma la cuota encima', async () => {
    const conceptos = [{ concepto: 'FORMALIZACION', monto: 15000, vencimiento: null, detalle: '' }]
    await guardarMes(leer(), { empresaId: EMPRESA.id, periodo: NOV, estado: 'no_enviado', conceptos, postergarHasta: null })
    await guardarServicio(leer(), nuevo({ total: 40000, cuotas: 2 }))
    expect(cargoDe('FORMALIZACION', 2026, 11)).toMatchObject({ monto: 35000, monto_servicios: 20000 })
    await eliminarServicio(leer(), tabla('servicios')[0].id)
    expect(cargoDe('FORMALIZACION', 2026, 11)).toMatchObject({ monto: 15000, monto_servicios: 0 })
  })

  it('dos servicios del mismo tipo suman sus cuotas sin perder cuál es cuál', async () => {
    await guardarServicio(leer(), nuevo({ total: 40000, cuotas: 2 }))
    await guardarServicio(leer(), nuevo({ total: 30000, cuotas: 1 }))
    expect(cargoDe('FORMALIZACION', 2026, 11)?.monto).toBe(20000 + 30000)
    expect(tabla('facturacion_items')).toHaveLength(2)
    expect(new Set(tabla('servicio_cuotas').map((c) => c.servicio_id)).size).toBe(2)
  })

  it('cada tipo va a su concepto: Operación Renta en Declaración de renta', async () => {
    await guardarServicio(leer(), nuevo({ total: 60000, cuotas: 1, tipo: 'Operación Renta AT 2027' }))
    await guardarServicio(leer(), nuevo({ total: 50000, cuotas: 1, tipo: 'Término de giro' }))
    expect(cargoDe('DECLARACION DE RENTA', 2026, 11)?.monto).toBe(60000)
    expect(cargoDe('TERMINO DE GIRO', 2026, 11)?.monto).toBe(50000)
  })

  it('una cuota pagada no se puede cambiar ni eliminar el servicio', async () => {
    await guardarServicio(leer(), nuevo({ total: 80000, cuotas: 4 }))
    await registrarPago(EMPRESA.id, NOV, { monto: 20000, fecha: '2026-11-25', glosa: '', concepto_destino: 'FORMALIZACION' })
    const servicio = tabla('servicios')[0]
    const cuotas = cuotasConPago(leer(), servicio)
    expect(cuotas.map((c) => [c.pagado, c.bloqueada])).toEqual([
      [20000, true],
      [0, false],
      [0, false],
      [0, false],
    ])
    const alterada = cuotas.map((c) => (c.numero === 1 ? { ...c, monto: 10000 } : { ...c, monto: c.numero === 2 ? 30000 : c.monto }))
    await expect(guardarServicio(leer(), { ...nuevo({ total: 80000, cuotas: 4 }), id: servicio.id, cuotas: alterada })).rejects.toThrow('cuota 1')
    await expect(eliminarServicio(leer(), servicio.id)).rejects.toThrow('pagos')
    // Las pendientes sí se reparten de nuevo.
    const resto = distribuirCuotas({ total: 80000, cantidad: 3, primera: NOV, diaVencimiento: 20, bloqueadas: cuotas })
    await guardarServicio(leer(), { ...nuevo({ total: 80000, cuotas: 3 }), id: servicio.id, cuotas: resto })
    expect([cargoDe('FORMALIZACION', 2026, 11)?.monto, cargoDe('FORMALIZACION', 2026, 12)?.monto, cargoDe('FORMALIZACION', 2027, 2)?.monto]).toEqual([
      20000, 30000, 0,
    ])
  })

  it('rechaza cuotas que no suman el total', async () => {
    const b = nuevo({ total: 80000, cuotas: 2 })
    b.cuotas[0].monto = 1000
    await expect(guardarServicio(leer(), b)).rejects.toThrow('Ajusta los montos')
  })
})

describe('F29 independiente del cobro', () => {
  it('marcar el F29 no cambia el cobro, y un pago no marca el F29', async () => {
    const conceptos = [{ concepto: 'HONORARIOS', monto: 50000, vencimiento: null, detalle: '' }]
    await guardarMes(leer(), { empresaId: EMPRESA.id, periodo: NOV, estado: 'enviado', conceptos, postergarHasta: null })
    await guardarF29(leer(), EMPRESA.id, NOV, { f29_estado: 'enviado' })
    let ob = tabla('obligaciones')[0]
    expect([ob.estado, ob.f29_estado]).toEqual(['enviado', 'enviado'])
    expect(ob.f29_fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/)

    await guardarF29(leer(), EMPRESA.id, NOV, { f29_estado: 'pendiente' })
    await registrarPago(EMPRESA.id, NOV, { monto: 50000, fecha: '2026-11-25', glosa: '', concepto_destino: 'PAGO TODO' })
    ob = tabla('obligaciones')[0]
    expect([ob.estado, ob.f29_estado, ob.f29_fecha]).toEqual(['enviado', 'pendiente', null])
    // Guardar el mes tampoco toca el F29.
    await guardarF29(leer(), EMPRESA.id, NOV, { f29_estado: 'no_corresponde', f29_notas: ' sin movimiento ' })
    await guardarMes(leer(), { empresaId: EMPRESA.id, periodo: NOV, estado: 'pagado', conceptos, postergarHasta: null })
    ob = tabla('obligaciones')[0]
    expect([ob.estado, ob.f29_estado, ob.f29_notas]).toEqual(['pagado', 'no_corresponde', 'sin movimiento'])
  })
})

describe('Cobranza con detalle', () => {
  it('el detalle aparece en ambos mensajes', async () => {
    const conceptos = [{ concepto: 'COBRANZA', monto: 25000, vencimiento: null, detalle: 'Certificado de deuda' }]
    await guardarMes(leer(), { empresaId: EMPRESA.id, periodo: NOV, estado: 'enviado', conceptos, postergarHasta: null })
    expect(cargoDe('COBRANZA', 2026, 11)?.detalle).toBe('Certificado de deuda')
    expect(mensajeMensual(NOV, conceptos)).toContain('• *Cobranza (Certificado de deuda):* $25.000')
    const deuda = lineasDeEmpresa(EMPRESA.id, leer())
    expect(mensajePendientes(deuda)).toContain('Noviembre 2026 · Cobranza (Certificado de deuda): $25.000')
  })
})
