import { describe, expect, it } from 'vitest'
import { normalizarEscenario } from './almacenSimulacion'

describe('simulaciones guardadas con el formato anterior', () => {
  it('clientes nuevos: un honorario pasa a los tres tramos y se descarta el término', () => {
    const e = normalizarEscenario({ id: 'a', tipo: 'clientes', referencia: '', cantidad: 2, honorario: 30000, desde: { anio: 2027, mes: 1 }, hasta: { anio: 2027, mes: 6 } })
    expect(e).toEqual({ id: 'a', tipo: 'clientes', referencia: '', cantidad: 2, honorarios: [30000, 30000, 30000], desde: { anio: 2027, mes: 1 } })
  })

  it('un ajuste por porcentaje queda en $0 y pide el monto', () => {
    const e = normalizarEscenario({ id: 'b', tipo: 'ajuste', referencia: 'Alza', porcentaje: -10, desde: { anio: 2027, mes: 1 }, hasta: null })
    expect(e).toMatchObject({ tipo: 'ajuste', sentido: 'rebaja', monto: 0 })
    expect(e.referencia).toContain('-10%')
    expect('porcentaje' in e || 'hasta' in e).toBe(false)
  })

  it('los formatos nuevos no cambian', () => {
    const nuevo = { id: 'c', tipo: 'ajuste', referencia: '', sentido: 'aumento', monto: 5000, desde: { anio: 2027, mes: 1 } }
    expect(normalizarEscenario(nuevo)).toEqual(nuevo)
  })
})
