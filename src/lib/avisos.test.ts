import { describe, expect, it } from 'vitest'
import { DURACION_AVISO, tipoDeAviso } from './avisos'

describe('avisos', () => {
  it('clasifica cada notificación y su duración', () => {
    expect(tipoDeAviso('✅ Guardado correctamente')).toBe('exito')
    expect(tipoDeAviso('❌ No se pudo guardar')).toBe('error')
    expect(tipoDeAviso('No se pudo copiar la imagen. Revisa los permisos del navegador.')).toBe('error')
    expect(tipoDeAviso('El navegador no autorizó la lectura de la carpeta.')).toBe('error')
    expect(tipoDeAviso('Guardando…')).toBe('carga')
    expect(tipoDeAviso('Procesando...')).toBe('carga')
    expect(tipoDeAviso('⚠ No se encontraron CSV de esta empresa y período en la carpeta.')).toBe('info')
    expect(tipoDeAviso('Imagen copiada')).toBe('info')
    expect(DURACION_AVISO).toEqual({ exito: 3000, info: 4000, carga: null, error: 10000 })
  })
})
