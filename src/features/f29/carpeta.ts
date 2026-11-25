import { limpiarRut } from '../../lib/formato'
import type { Periodo } from '../obligaciones/calculos'
import { elegirArchivosRcv, rutEnNombre } from './rcv'

/**
 * Carpeta RCV: búsqueda automática de los CSV por RUT y período.
 * Usa el acceso a carpetas del navegador (Chrome o Edge de escritorio). Solo se
 * recuerda el permiso sobre la carpeta, nunca el contenido de los archivos.
 */

// La API aún no está en los tipos estándar de TypeScript.
/* eslint-disable @typescript-eslint/no-explicit-any */
type Carpeta = any

export const carpetaDisponible = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window

function abrirBase(): Promise<IDBDatabase> {
  return new Promise((ok, error) => {
    const pedido = indexedDB.open('tribuapp-f29', 1)
    pedido.onupgradeneeded = () => pedido.result.createObjectStore('carpetas')
    pedido.onsuccess = () => ok(pedido.result)
    pedido.onerror = () => error(pedido.error)
  })
}

async function recordar(carpeta: Carpeta) {
  try {
    const base = await abrirBase()
    base.transaction('carpetas', 'readwrite').objectStore('carpetas').put(carpeta, 'rcv')
  } catch {
    /* sin recordar: se volverá a pedir */
  }
}

async function recuperar(): Promise<Carpeta | null> {
  try {
    const base = await abrirBase()
    return await new Promise((ok, error) => {
      const pedido = base.transaction('carpetas', 'readonly').objectStore('carpetas').get('rcv')
      pedido.onsuccess = () => ok(pedido.result ?? null)
      pedido.onerror = () => error(pedido.error)
    })
  } catch {
    return null
  }
}

async function conPermiso(carpeta: Carpeta, pedir: boolean): Promise<boolean> {
  if (!carpeta) return false
  const opciones = { mode: 'read' }
  if ((await carpeta.queryPermission(opciones)) === 'granted') return true
  return pedir && (await carpeta.requestPermission(opciones)) === 'granted'
}

let actual: Carpeta | null = null

/** Abre el selector de carpetas. Devuelve el nombre de la carpeta, o null si se canceló. */
export async function elegirCarpeta(): Promise<string | null> {
  try {
    const carpeta = await (window as any).showDirectoryPicker({ mode: 'read' })
    if (!(await conPermiso(carpeta, true))) return null
    actual = carpeta
    await recordar(carpeta)
    return carpeta.name
  } catch {
    return null
  }
}

/** Nombre de la carpeta recordada si su permiso sigue vigente. */
export async function carpetaRecordada(): Promise<string | null> {
  actual ??= await recuperar()
  return actual && (await conPermiso(actual, false)) ? actual.name : null
}

/**
 * Pide el permiso de lectura de la carpeta recordada si hace falta. Debe llamarse
 * desde un clic: el navegador solo muestra la autorización ante una acción del usuario.
 */
export async function asegurarPermiso(): Promise<boolean> {
  actual ??= await recuperar()
  return !!actual && (await conPermiso(actual, true))
}

/** ¿Hay una carpeta configurada (aunque su permiso deba renovarse)? */
export async function carpetaGuardada(): Promise<boolean> {
  actual ??= await recuperar()
  return !!actual
}

/** ¿Se puede leer la carpeta ahora mismo, sin preguntar? */
export async function permisoVigente(): Promise<boolean> {
  actual ??= await recuperar()
  return !!actual && (await conPermiso(actual, false))
}

/**
 * Busca en la carpeta los CSV de ventas y del registro de compras de la empresa
 * y el período. Solo usa archivos con el mismo RUT y período en el nombre; si hay
 * duplicados, el más reciente.
 */
export async function buscarRcv(rut: string, periodo: Periodo): Promise<{ archivos: File[]; avisos: string[] }> {
  actual ??= await recuperar()
  if (!actual || !(await conPermiso(actual, false))) throw new Error('La carpeta RCV no está autorizada. Pulsa «Autorizar carpeta».')
  const enCarpeta: { nombre: string; modificado: number; archivo: File }[] = []
  const cuerpo = limpiarRut(rut).slice(0, -1)
  for await (const [nombre, entrada] of actual.entries()) {
    if (entrada.kind !== 'file' || !nombre.toLowerCase().endsWith('.csv') || rutEnNombre(nombre) !== cuerpo) continue
    const archivo: File = await entrada.getFile()
    enCarpeta.push({ nombre, modificado: archivo.lastModified, archivo })
  }
  const { elegidos, avisos } = elegirArchivosRcv(enCarpeta, rut, periodo)
  return { archivos: enCarpeta.filter((a) => elegidos.includes(a.nombre)).map((a) => a.archivo), avisos }
}
