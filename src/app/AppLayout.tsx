import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from './AuthProvider'
import { NAVEGACION, type ItemNavegacion } from './navegacion'

function Icono({ trazo }: { trazo: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={trazo} />
    </svg>
  )
}

function EnlaceLateral({ item }: { item: ItemNavegacion }) {
  return (
    <NavLink
      to={item.ruta}
      end={item.ruta === '/'}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
          isActive ? 'bg-white/15 font-semibold text-white' : 'text-white/85 hover:bg-white/10 hover:text-white'
        }`
      }
    >
      <Icono trazo={item.icono} />
      {item.titulo}
    </NavLink>
  )
}

function EnlaceInferior({ item }: { item: ItemNavegacion }) {
  return (
    <NavLink
      to={item.ruta}
      end={item.ruta === '/'}
      className={({ isActive }) =>
        `flex min-w-0 flex-1 basis-0 flex-col items-center gap-1 py-2 text-[10px] tracking-tight ${
          isActive ? 'font-semibold text-azul' : 'text-gris'
        }`
      }
    >
      <Icono trazo={item.icono} />
      {item.corto}
    </NavLink>
  )
}

export function AppLayout() {
  const { modoLocal, sesion, correo, cerrarSesion } = useAuth()

  return (
    <div className="flex h-full flex-col md:flex-row">
      {/* Menú lateral (computador) */}
      <aside className="hidden w-64 shrink-0 flex-col bg-azul p-4 md:flex">
        <div className="mb-7 px-3 pt-3">
          <img src="/logo-somos-tributek.png" alt="Somos Tributek" className="h-auto w-full max-w-[188px]" width={600} height={143} />
          <p className="mt-2.5 text-[11px] font-medium uppercase tracking-[0.2em] text-white/55">TribuApp</p>
        </div>
        <nav className="flex flex-1 flex-col gap-1" aria-label="Módulos">
          {NAVEGACION.map((item) => (
            <EnlaceLateral key={item.ruta} item={item} />
          ))}
        </nav>
        {sesion && (
          <div className="border-t border-white/10 pt-2">
            {correo && <p className="truncate px-3 pb-0.5 text-[11px] text-white/45">{correo}</p>}
            <button
              type="button"
              onClick={cerrarSesion}
              className="w-full rounded-lg px-3 py-1.5 text-left text-xs text-white/55 hover:bg-white/10 hover:text-white"
            >
              Cerrar sesión
            </button>
          </div>
        )}
      </aside>

      {/* Encabezado (celular) */}
      <header className="flex items-center justify-between bg-azul px-4 py-3 md:hidden">
        <span className="flex items-center gap-2.5">
          <img src="/logo-somos-tributek.png" alt="Somos Tributek" className="h-7 w-auto" width={600} height={143} />
          <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/55">TribuApp</span>
        </span>
        {sesion && (
          <button type="button" onClick={cerrarSesion} className="text-sm text-rosado">
            Salir
          </button>
        )}
      </header>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {modoLocal && (
          <p className="bg-rosado px-4 py-2 text-center text-xs text-azul-oscuro">
            Modo local: sin inicio de sesión ni sincronización. Datos ficticios guardados solo en este navegador.
          </p>
        )}
        <main className="min-h-0 flex-1 overflow-y-auto p-4 md:p-8">
          <Outlet />
        </main>
      </div>

      {/* Barra inferior (celular) */}
      <nav
        className="flex overflow-x-auto border-t border-black/10 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Módulos"
      >
        {NAVEGACION.map((item) => (
          <EnlaceInferior key={item.ruta} item={item} />
        ))}
      </nav>
    </div>
  )
}
