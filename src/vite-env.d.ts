/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
  /** Correos que pueden iniciar sesión, separados por coma. */
  readonly VITE_CORREOS_AUTORIZADOS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
