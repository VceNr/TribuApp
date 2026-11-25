import { Navigate, Route, Routes } from 'react-router-dom'
import { LoginPage } from '../features/auth/LoginPage'
import { BalancesPage } from '../features/balances/BalancesPage'
import { F29Page } from '../features/f29/F29Page'
import { FacturacionPage } from '../features/facturacion/FacturacionPage'
import { InicioPage } from '../features/inicio/InicioPage'
import { ObligacionesPage } from '../features/obligaciones/ObligacionesPage'
import { ProyeccionesPage } from '../features/proyecciones/ProyeccionesPage'
import { AppLayout } from './AppLayout'
import { useAuth } from './AuthProvider'

export function App() {
  const { cargando, modoLocal, sesion } = useAuth()

  // Una versión publicada sin Supabase quedaría abierta a cualquiera, sin inicio de sesión.
  if (modoLocal && import.meta.env.PROD && import.meta.env.MODE !== 'pruebas') {
    return (
      <div className="mx-auto max-w-md p-8 text-center text-sm">
        <p className="font-semibold">TribuApp no está configurada.</p>
        <p className="mt-2 text-gris">
          Faltan las variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en el servidor. Agrégalas y vuelve a
          desplegar.
        </p>
      </div>
    )
  }

  if (cargando) {
    return <p className="p-8 text-center text-sm text-gris">Cargando…</p>
  }

  if (!modoLocal && !sesion) {
    return <LoginPage />
  }

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<InicioPage />} />
        <Route path="obligaciones" element={<ObligacionesPage />} />
        <Route path="facturacion" element={<FacturacionPage />} />
        <Route path="f29" element={<F29Page />} />
        <Route path="balances" element={<BalancesPage />} />
        <Route path="proyecciones" element={<ProyeccionesPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
