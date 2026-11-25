import { describe, expect, it } from 'vitest'
import {
  checklistCompleto,
  contenidoVacio,
  leerUtilidad,
  respondidas,
  validarChecklist,
  validarContenido,
} from './calculos'

describe('checklist', () => {
  it('cuenta respuestas y detecta cuando está completo', () => {
    expect(respondidas(undefined)).toBe(0)
    expect(respondidas({ gastos: 'SI', arriendos: 'NO' })).toBe(2)
    expect(checklistCompleto({ gastos: 'SI', arriendos: 'NO' })).toBe(false)
    expect(checklistCompleto({ gastos: 'SI', arriendos: 'NO', honorarios: 'NO', remuneraciones: 'SI' })).toBe(true)
  })

  it('exige al menos una respuesta y descarta claves desconocidas', () => {
    expect(() => validarChecklist({})).toThrow('al menos un concepto')
    expect(validarChecklist({ gastos: 'SI', otra: 'SI' })).toEqual({ gastos: 'SI' })
  })
})

describe('contenido de la ficha', () => {
  it('acepta montos enteros y conserva solo los conceptos conocidos', () => {
    const c = validarContenido({
      ...contenidoVacio(),
      secciones: { gastos: { monto: 150000, notas: 'ok', revisado: true }, ajeno: { monto: 1, notas: '', revisado: false } },
      partidas: [{ concepto: 'Ajuste', monto: -5000 }],
    })
    expect(Object.keys(c.secciones)).toEqual(['gastos'])
    expect(c.partidas[0].monto).toBe(-5000)
  })

  it('rechaza decimales y más de 200 partidas', () => {
    expect(() => validarContenido({ ...contenidoVacio(), partidas: [{ concepto: 'x', monto: 1.5 }] })).toThrow('enteros')
    const muchas = Array.from({ length: 201 }, () => ({ concepto: '', monto: 0 }))
    expect(() => validarContenido({ ...contenidoVacio(), partidas: muchas })).toThrow('200')
  })
})

describe('utilidad estimada', () => {
  it('vacío es sin estimar; admite pérdidas; rechaza decimales', () => {
    expect(leerUtilidad('  ')).toBeNull()
    expect(leerUtilidad('2500000')).toBe(2500000)
    expect(leerUtilidad('-300000')).toBe(-300000)
    expect(() => leerUtilidad('10.5')).toThrow('enteros')
  })
})
