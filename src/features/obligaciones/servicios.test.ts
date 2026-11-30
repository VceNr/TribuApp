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

const { guardarEmpresa, guardarF29, guardarMes, guardarServicio, eliminarServicio, registrarPago } = await import('./acciones')
const { avanceServicio, correccionesDeFacturacion, distribuirCuotas, estadoDeServicio, cuotasConPago } = await import('./servicios')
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

  it('una cuota pagada se puede editar y el reparto conserva las pagadas', async () => {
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
    // Recalcular conserva la pagada y reparte el saldo.
    const resto = distribuirCuotas({ total: 80000, cantidad: 3, primera: NOV, diaVencimiento: 20, bloqueadas: cuotas })
    await guardarServicio(leer(), { ...nuevo({ total: 80000, cuotas: 3 }), id: servicio.id, cuotas: resto })
    expect([cargoDe('FORMALIZACION', 2026, 11)?.monto, cargoDe('FORMALIZACION', 2026, 12)?.monto, cargoDe('FORMALIZACION', 2027, 2)?.monto]).toEqual([
      20000, 30000, 0,
    ])
    // La cuota pagada también se puede cambiar directamente; el pago se conserva.
    const editadas = cuotasConPago(leer(), servicio).map((c) => ({ ...c, monto: c.numero === 1 ? 10000 : c.numero === 2 ? 40000 : c.monto }))
    await guardarServicio(leer(), { ...nuevo({ total: 80000, cuotas: 3 }), id: servicio.id, cuotas: editadas })
    expect(cargoDe('FORMALIZACION', 2026, 11)?.monto).toBe(10000)
    expect(tabla('pagos').map((p) => p.monto)).toEqual([20000])
  })

  it('un pago dirigido compartido entre dos servicios solo se rebaja en la parte del eliminado', async () => {
    await guardarServicio(leer(), nuevo({ total: 20000, cuotas: 1 }))
    await guardarServicio(leer(), nuevo({ total: 30000, cuotas: 1 }))
    const [primero, segundo] = tabla('servicios')
    await registrarPago(EMPRESA.id, NOV, { monto: 50000, fecha: '2026-11-20', glosa: '', concepto_destino: 'FORMALIZACION' })
    await eliminarServicio(leer(), primero.id)
    expect(tabla('pagos').map((p) => p.monto)).toEqual([30000])
    expect(cuotasConPago(leer(), segundo).map((c) => c.saldo)).toEqual([0])
  })

  it('eliminar un servicio pagado borra sus cuotas, su factura interna y solo sus pagos', async () => {
    await guardarMes(leer(), {
      empresaId: EMPRESA.id,
      periodo: NOV,
      estado: 'no_enviado',
      conceptos: [{ concepto: 'HONORARIOS', monto: 50000, vencimiento: null, detalle: '' }],
      postergarHasta: null,
    })
    await guardarServicio(leer(), nuevo({ total: 40000, cuotas: 2 }))
    await guardarServicio(leer(), nuevo({ total: 30000, cuotas: 1, tipo: 'Término de giro', primera: { anio: 2027, mes: 1 } }))
    const [formalizacion, termino] = tabla('servicios')
    // Un pago dirigido a la 1.ª cuota y uno «PAGO TODO» que cubre honorarios y la 2.ª cuota (diciembre).
    await registrarPago(EMPRESA.id, NOV, { monto: 20000, fecha: '2026-11-20', glosa: '', concepto_destino: 'FORMALIZACION' })
    await registrarPago(EMPRESA.id, NOV, { monto: 70000, fecha: '2026-11-21', glosa: '', concepto_destino: 'PAGO TODO' })
    tabla('facturacion_items').find((f) => f.servicio_id === formalizacion.id)!.numero_factura = '123'

    await eliminarServicio(leer(), formalizacion.id)

    expect(tabla('servicios').map((s) => s.id)).toEqual([termino.id])
    expect(tabla('servicio_cuotas').every((c) => c.servicio_id === termino.id)).toBe(true)
    expect(tabla('facturacion_items').map((f) => f.servicio_id)).toEqual([termino.id])
    // El pago dirigido a la formalización se borra; el «PAGO TODO» se conserva completo.
    const pagos = tabla('pagos')
    expect(pagos.map((p) => [p.concepto_destino, p.monto])).toEqual([['PAGO TODO', 70000]])
    const lineas = lineasDeEmpresa(EMPRESA.id, leer())
    const saldo = (c: string) => lineas.filter((l) => l.cargo.concepto === c).reduce((s, l) => s + l.saldo, 0)
    // Honorarios siguen pagados, no quedan cobros de formalización y el saldo del «PAGO TODO» pasa al término de giro.
    expect([saldo('HONORARIOS'), saldo('TERMINO DE GIRO'), saldo('FORMALIZACION')]).toEqual([0, 10000, 0])
  })

  it('Operación Renta AT 2027 se factura una sola vez en el mes de su última cuota', async () => {
    const ENE27 = { anio: 2027, mes: 1 }
    await guardarServicio(leer(), nuevo({ total: 60000, cuotas: 4, tipo: 'Operación Renta AT 2027', primera: ENE27 }))
    expect(tabla('facturacion_items').map((f) => [f.anio, f.mes, f.monto])).toEqual([[2027, 4, 60000]])
    // Las cuotas siguen en las obligaciones de enero a abril.
    expect([1, 2, 3, 4].map((m) => cargoDe('DECLARACION DE RENTA', 2027, m)?.monto)).toEqual([15000, 15000, 15000, 15000])
    // Cambiar la fecha de la última cuota mueve el mes de facturación.
    const servicio = tabla('servicios')[0]
    const cuotas = cuotasConPago(leer(), servicio).map((c) => (c.numero === 4 ? { ...c, vencimiento: '2027-05-10' } : c))
    await guardarServicio(leer(), { ...nuevo({ total: 60000, cuotas: 4, tipo: 'Operación Renta AT 2027', primera: ENE27 }), id: servicio.id, cuotas })
    expect(tabla('facturacion_items').map((f) => [f.anio, f.mes, f.monto])).toEqual([[2027, 5, 60000]])
    // Los demás servicios siguen en su mes de registro.
    await guardarServicio(leer(), nuevo({ total: 80000, cuotas: 4, primera: ENE27 }))
    expect(tabla('facturacion_items').find((f) => f.glosa === 'FORMALIZACIÓN')).toMatchObject({ anio: 2026, mes: 11 })
  })

  it('corrige las Operación Renta ya registradas en el mes de creación, sin tocar las facturadas', () => {
    const s = (id: string, tipo: string) => ({ id, empresa_id: 'emp', tipo, fecha: '2026-11-10' })
    const cuota = (servicio_id: string, numero: number, mes: number) => ({ id: `${servicio_id}${numero}`, servicio_id, numero, anio: 2027, mes, monto: 15000, vencimiento: `2027-0${mes}-20` })
    const item = (id: string, servicio_id: string, numero_factura = '') => ({ id, servicio_id, anio: 2026, mes: 11, estado: 'PENDIENTE', numero_factura, numero_nota_credito: '', factura_reemplazo: '' })
    const datos = {
      servicios: [s('r1', 'Operación Renta AT 2027'), s('r2', 'Operación Renta AT 2027'), s('f1', 'Formalización')],
      servicio_cuotas: [cuota('r1', 1, 1), cuota('r1', 2, 4), cuota('r2', 1, 3), cuota('f1', 1, 2)],
      facturacion_items: [item('a', 'r1'), item('b', 'r2', '555'), item('c', 'f1')],
    } as unknown as Datos
    expect(correccionesDeFacturacion(datos).map((f) => [f.id, f.anio, f.mes])).toEqual([['a', 2027, 4]])
  })

  it('rechaza cuotas que no suman el total', async () => {
    const b = nuevo({ total: 80000, cuotas: 2 })
    b.cuotas[0].monto = 1000
    await expect(guardarServicio(leer(), b)).rejects.toThrow('Ajusta los montos')
  })
})

describe('inicio de servicios y honorarios en $0', () => {
  const mes = (p: { anio: number; mes: number }, conceptos: { concepto: string; monto: number }[]) =>
    guardarMes(leer(), {
      empresaId: EMPRESA.id,
      periodo: p,
      estado: 'no_enviado',
      conceptos: conceptos.map((c) => ({ ...c, vencimiento: '2026-01-20', detalle: '' })),
      postergarHasta: null,
    })

  it('un honorario dejado en $0 se guarda y no queda pendiente', async () => {
    await mes(NOV, [{ concepto: 'HONORARIOS', monto: 0 }])
    expect(cargoDe('HONORARIOS', 2026, 11)).toMatchObject({ monto: 0, vencimiento: null })
    const lineas = lineasDeEmpresa(EMPRESA.id, leer())
    expect(lineas.reduce((s, l) => s + l.saldo, 0)).toBe(0)
  })

  it('antes del inicio no se guarda honorario en $0 (no hay honorario automático)', async () => {
    memoria.tablas.empresas = [{ ...EMPRESA, fecha_ingreso: '2026-07-01' } as Empresa]
    await mes({ anio: 2026, mes: 3 }, [{ concepto: 'HONORARIOS', monto: 0 }, { concepto: 'IMPUESTOS', monto: 12000 }])
    expect(cargoDe('HONORARIOS', 2026, 3)).toBeUndefined()
    // Otras obligaciones de meses anteriores sí se registran a mano.
    expect(cargoDe('IMPUESTOS', 2026, 3)?.monto).toBe(12000)
  })

  it('corregir el inicio quita los honorarios anteriores y conserva pagos y otros conceptos', async () => {
    for (const m of [1, 2, 7]) await mes({ anio: 2026, mes: m }, [{ concepto: 'HONORARIOS', monto: 50000 }, { concepto: 'IMPUESTOS', monto: m === 2 ? 9000 : 0 }])
    await registrarPago(EMPRESA.id, { anio: 2026, mes: 1 }, { monto: 50000, fecha: '2026-01-25', glosa: '', concepto_destino: 'PAGO TODO' })
    await guardarEmpresa(leer(), { ...EMPRESA, fecha_ingreso: '2026-07' }, { quitarHonorariosAnteriores: true })
    expect(tabla('empresas')[0].fecha_ingreso).toBe('2026-07-01')
    expect([cargoDe('HONORARIOS', 2026, 1), cargoDe('HONORARIOS', 2026, 2)]).toEqual([undefined, undefined])
    expect(cargoDe('HONORARIOS', 2026, 7)?.monto).toBe(50000)
    expect(cargoDe('IMPUESTOS', 2026, 2)?.monto).toBe(9000)
    // El pago se conserva y cubre los cobros vigentes (impuestos de febrero y honorario de julio).
    expect(tabla('pagos').map((p) => p.monto)).toEqual([50000])
    const lineas = lineasDeEmpresa(EMPRESA.id, leer())
    expect(lineas.reduce((s, l) => s + l.saldo, 0)).toBe(9000 + 50000 - 50000)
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
