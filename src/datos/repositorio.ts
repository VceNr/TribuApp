import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Tabla, Tablas } from '../types/datos'

/**
 * Único punto de acceso a los datos. Las pantallas y acciones solo conocen esta
 * interfaz, así que cambiar de almacenamiento local a Supabase no las afecta.
 */
export interface Repositorio {
  listar<T extends Tabla>(tabla: T): Promise<Tablas[T][]>
  /** Inserta o reemplaza por `id`. */
  guardar<T extends Tabla>(tabla: T, filas: Tablas[T][]): Promise<void>
  eliminar(tabla: Tabla, ids: string[]): Promise<void>
}

const clave = (tabla: Tabla) => `tribuapp:v1:${tabla}`

function leer<T extends Tabla>(tabla: T): Tablas[T][] {
  try {
    return JSON.parse(localStorage.getItem(clave(tabla)) ?? '[]')
  } catch {
    return []
  }
}

/** Datos de prueba guardados en este navegador. */
export const repositorioLocal: Repositorio = {
  async listar(tabla) {
    return leer(tabla)
  },
  async guardar(tabla, filas) {
    const porId = new Map(leer(tabla).map((f) => [f.id, f]))
    for (const fila of filas) porId.set(fila.id, fila)
    localStorage.setItem(clave(tabla), JSON.stringify([...porId.values()]))
  },
  async eliminar(tabla, ids) {
    const quitar = new Set(ids)
    localStorage.setItem(clave(tabla), JSON.stringify(leer(tabla).filter((f) => !quitar.has(f.id))))
  },
}

function crearRepositorioSupabase(sb: SupabaseClient): Repositorio {
  return {
    async listar(tabla) {
      const { data, error } = await sb.from(tabla).select('*')
      if (error) throw new Error(error.message)
      return data as never
    },
    async guardar(tabla, filas) {
      if (!filas.length) return
      const { error } = await sb.from(tabla).upsert(filas as never)
      if (error) throw new Error(error.message)
    },
    async eliminar(tabla, ids) {
      if (!ids.length) return
      const { error } = await sb.from(tabla).delete().in('id', ids)
      if (error) throw new Error(error.message)
    },
  }
}

export const repo: Repositorio = supabase ? crearRepositorioSupabase(supabase) : repositorioLocal
