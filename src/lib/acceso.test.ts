import { describe, expect, it } from 'vitest'
import { correoAutorizado, listaDeCorreos } from './acceso'

// Correos ficticios.
const LISTA = ' Oficina@Ejemplo.test , socio@ejemplo.test '

describe('lista de correos autorizados', () => {
  it('separa, limpia espacios y pasa a minúsculas', () => {
    expect(listaDeCorreos(LISTA)).toEqual(['oficina@ejemplo.test', 'socio@ejemplo.test'])
  })

  it('una variable vacía o ausente da una lista vacía', () => {
    expect(listaDeCorreos('')).toEqual([])
    expect(listaDeCorreos(undefined)).toEqual([])
    expect(listaDeCorreos(' , ')).toEqual([])
  })
})

describe('autorización', () => {
  const lista = listaDeCorreos(LISTA)

  it('acepta un correo de la lista sin importar mayúsculas ni espacios', () => {
    expect(correoAutorizado('oficina@ejemplo.test', lista)).toBe(true)
    expect(correoAutorizado('  OFICINA@Ejemplo.TEST ', lista)).toBe(true)
  })

  it('rechaza cualquier otro correo y los valores vacíos', () => {
    expect(correoAutorizado('ajeno@ejemplo.test', lista)).toBe(false)
    expect(correoAutorizado('', lista)).toBe(false)
    expect(correoAutorizado(null, lista)).toBe(false)
    expect(correoAutorizado(undefined, lista)).toBe(false)
  })

  it('sin lista configurada no restringe en la aplicación', () => {
    expect(correoAutorizado('cualquiera@ejemplo.test', [])).toBe(true)
  })
})
