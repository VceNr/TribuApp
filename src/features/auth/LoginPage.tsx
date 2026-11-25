import { useState, type FormEvent } from 'react'
import { useAuth } from '../../app/AuthProvider'

export function LoginPage() {
  const { iniciarSesion } = useAuth()
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault()
    setEnviando(true)
    setError(await iniciarSesion(correo, clave))
    setEnviando(false)
  }

  const campo =
    'mt-1 w-full rounded-lg border border-black/15 bg-white px-3 py-2.5 text-sm focus:border-azul focus:outline-none'

  return (
    <div className="flex min-h-full items-center justify-center p-4">
      <form onSubmit={alEnviar} className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight text-azul">TribuApp</h1>
        <p className="mb-6 text-sm text-gris">Somos Tributek · Acceso privado</p>
        <p className="mb-4 rounded-lg bg-gris-claro px-3 py-2 text-xs text-gris">
          Solo pueden entrar las cuentas autorizadas de la oficina.
        </p>

        <label className="block text-sm font-medium">
          Correo
          <input
            type="email"
            required
            autoComplete="username"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            className={campo}
          />
        </label>

        <label className="mt-4 block text-sm font-medium">
          Contraseña
          <input
            type="password"
            required
            autoComplete="current-password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            className={campo}
          />
        </label>

        {error && (
          <p role="alert" className="mt-4 text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={enviando}
          className="mt-6 w-full rounded-lg bg-azul py-2.5 text-sm font-semibold text-white hover:bg-azul-oscuro disabled:opacity-60"
        >
          {enviando ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>
    </div>
  )
}
