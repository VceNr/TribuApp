import type { Balance, ContenidoBalance, SeccionBalance } from '../../types/datos'

/** Reglas de Balances, portadas del sistema original. */

export const CONCEPTOS_BALANCE = [
  ['gastos', 'Gastos'],
  ['arriendos', 'Arriendos'],
  ['honorarios', 'Boletas de honorarios'],
  ['remuneraciones', 'Remuneraciones'],
] as const

export const etiquetaBalance = (clave: string) =>
  CONCEPTOS_BALANCE.find(([k]) => k === clave)?.[1] ?? clave

type Checklist = Balance['checklist'] | undefined

export const respondidas = (c: Checklist) => CONCEPTOS_BALANCE.filter(([k]) => c?.[k] === 'SI' || c?.[k] === 'NO').length
export const checklistCompleto = (c: Checklist) => respondidas(c) === CONCEPTOS_BALANCE.length

export const contenidoVacio = (): ContenidoBalance => ({ secciones: {}, informacion: '', notas: '', partidas: [] })
export const seccionVacia = (): SeccionBalance => ({ monto: 0, notas: '', revisado: false })

export function balanceVacio(empresaId: string, anioTributario: number): Balance {
  return {
    id: '',
    empresa_id: empresaId,
    anio_tributario: anioTributario,
    checklist: {},
    estado: 'SIN INICIAR',
    contenido: contenidoVacio(),
    utilidad_estimada: null,
    actualizado_en: '',
  }
}

export function validarChecklist(c: Checklist): Balance['checklist'] {
  const salida: Balance['checklist'] = {}
  for (const [k] of CONCEPTOS_BALANCE) {
    const r = c?.[k]
    if (r === 'SI' || r === 'NO') salida[k] = r
  }
  if (!Object.keys(salida).length) throw new Error('Responde al menos un concepto para guardar.')
  return salida
}

export function validarContenido(c: ContenidoBalance): ContenidoBalance {
  if (c.partidas.length > 200) throw new Error('La ficha admite hasta 200 montos.')
  const texto = (v: string, max: number) => {
    if (v.length > max) throw new Error('Hay un texto demasiado extenso.')
    return v
  }
  const pesos = (n: number) => {
    if (!Number.isSafeInteger(n)) throw new Error('Ingresa montos enteros en pesos.')
    return n
  }
  const secciones: ContenidoBalance['secciones'] = {}
  for (const [k] of CONCEPTOS_BALANCE) {
    const s = c.secciones[k]
    if (s) secciones[k] = { monto: pesos(s.monto || 0), notas: texto(s.notas, 20000), revisado: !!s.revisado }
  }
  return {
    secciones,
    informacion: texto(c.informacion, 20000),
    notas: texto(c.notas, 30000),
    partidas: c.partidas.map((p) => ({ concepto: texto(p.concepto, 200), monto: pesos(p.monto || 0) })),
  }
}

/** Acepta vacío (sin estimar) o un entero, que puede ser negativo si hay pérdida. */
export function leerUtilidad(valor: string): number | null {
  if (valor.trim() === '') return null
  const n = Number(valor)
  if (!Number.isSafeInteger(n)) throw new Error('Ingresa la utilidad en pesos enteros.')
  return n
}
