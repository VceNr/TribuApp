import type { Session } from '@supabase/supabase-js'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { correoAutorizado } from '../lib/acceso'
import { supabase } from '../lib/supabase'

interface AuthState {
  /** `true` mientras se recupera la sesión guardada. */
  cargando: boolean
  /** Sin Supabase configurado: la app se abre sin inicio de sesión. */
  modoLocal: boolean
  sesion: Session | null
  correo: string | null
  iniciarSesion: (correo: string, clave: string) => Promise<string | null>
  cerrarSesion: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

const NO_AUTORIZADO = 'Esta cuenta no tiene acceso a TribuApp.'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null)
  const [cargando, setCargando] = useState(supabase !== null)

  /** Acepta la sesión solo si su correo está autorizado; si no, la cierra. */
  const aceptar = useCallback(async (nueva: Session | null) => {
    if (nueva && !correoAutorizado(nueva.user.email)) {
      await supabase?.auth.signOut()
      setSesion(null)
      return false
    }
    setSesion(nueva)
    return true
  }, [])

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(async ({ data }) => {
      await aceptar(data.session)
      setCargando(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_evento, nueva) => {
      void aceptar(nueva)
    })
    return () => data.subscription.unsubscribe()
  }, [aceptar])

  const valor = useMemo<AuthState>(
    () => ({
      cargando,
      modoLocal: supabase === null,
      sesion,
      correo: sesion?.user.email ?? null,
      async iniciarSesion(correo, clave) {
        if (!supabase) return 'Supabase no está configurado.'
        // Se comprueba antes de enviar la contraseña, y otra vez con la sesión ya creada.
        if (!correoAutorizado(correo)) return NO_AUTORIZADO
        const { data, error } = await supabase.auth.signInWithPassword({ email: correo.trim(), password: clave })
        if (error) return 'Correo o contraseña incorrectos.'
        return (await aceptar(data.session)) ? null : NO_AUTORIZADO
      },
      async cerrarSesion() {
        await supabase?.auth.signOut()
        setSesion(null)
      },
    }),
    [cargando, sesion, aceptar],
  )

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return ctx
}
