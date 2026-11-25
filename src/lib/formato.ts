const clp = new Intl.NumberFormat('es-CL', {
  style: 'currency',
  currency: 'CLP',
  maximumFractionDigits: 0,
})

/** 1234567 → "$1.234.567" */
export function formatoCLP(monto: number): string {
  return clp.format(Math.round(monto))
}

/** Deja solo dígitos y K: "12.345.678-5" → "123456785" */
export function limpiarRut(rut: string): string {
  return rut.replace(/[^0-9kK]/g, '').toUpperCase()
}

/** "2026-11-20" → "20/11/2026" */
export function formatoFecha(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

export function digitoVerificador(cuerpo: string): string {
  let suma = 0
  let factor = 2
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * factor
    factor = factor === 7 ? 2 : factor + 1
  }
  const resto = 11 - (suma % 11)
  if (resto === 11) return '0'
  if (resto === 10) return 'K'
  return String(resto)
}

export function rutValido(rut: string): boolean {
  const limpio = limpiarRut(rut)
  if (!/^\d{7,8}[\dK]$/.test(limpio)) return false
  return digitoVerificador(limpio.slice(0, -1)) === limpio.slice(-1)
}

/** "123456785" → "12.345.678-5". Devuelve el texto original si no parece un RUT. */
export function formatoRut(rut: string): string {
  const limpio = limpiarRut(rut)
  if (limpio.length < 2) return rut
  const cuerpo = limpio.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${cuerpo}-${limpio.slice(-1)}`
}
