import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

/**
 * Cliente de Supabase. Es `null` mientras no existan las variables de entorno
 * (ver `.env.example`); en ese caso la aplicación funciona en modo local,
 * sin inicio de sesión ni sincronización.
 */
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null

export const supabaseConfigurado = supabase !== null
