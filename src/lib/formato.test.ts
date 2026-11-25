import { describe, expect, it } from 'vitest'
import { formatoCLP, formatoRut, rutValido } from './formato'

// RUT ficticios de uso habitual en pruebas; no corresponden a clientes.
describe('rutValido', () => {
  it('acepta RUT con dígito verificador correcto', () => {
    expect(rutValido('12.345.678-5')).toBe(true)
    expect(rutValido('11111111-1')).toBe(true)
  })

  it('rechaza dígito verificador incorrecto o formato inválido', () => {
    expect(rutValido('12.345.678-9')).toBe(false)
    expect(rutValido('abc')).toBe(false)
    expect(rutValido('')).toBe(false)
  })
})

describe('formatoRut', () => {
  it('agrega puntos y guion', () => {
    expect(formatoRut('123456785')).toBe('12.345.678-5')
    expect(formatoRut('1234567k')).toBe('1.234.567-K')
  })
})

describe('formatoCLP', () => {
  it('usa separador de miles chileno y sin decimales', () => {
    expect(formatoCLP(1234567.4)).toBe('$1.234.567')
  })
})
