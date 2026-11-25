/**
 * Control de acceso por correo. Es una segunda barrera visible en la aplicación:
 * la protección real está en la base de datos (tabla `usuarios_autorizados` y las
 * políticas de seguridad por fila). Los correos no se escriben en el código; se
 * leen de la variable de entorno VITE_CORREOS_AUTORIZADOS (ver .env.example).
 */

export const normalizarCorreo = (correo: string) => correo.trim().toLowerCase()

/** Convierte el texto «a@x, b@y» en una lista limpia. Vacía significa «sin restricción». */
export function listaDeCorreos(valor: string | undefined): string[] {
  return (valor ?? '')
    .split(',')
    .map(normalizarCorreo)
    .filter(Boolean)
}

/** Lista configurada en el entorno. */
export const correosAutorizados = () => listaDeCorreos(import.meta.env.VITE_CORREOS_AUTORIZADOS)

export function correoAutorizado(correo: string | null | undefined, lista = correosAutorizados()): boolean {
  if (!lista.length) return true
  return !!correo && lista.includes(normalizarCorreo(correo))
}
