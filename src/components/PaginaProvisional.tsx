interface Props {
  titulo: string
  descripcion: string
  /** Etapa del plan en que se construye el módulo. */
  etapa: number
  contenido: string[]
}

/** Pantalla temporal de un módulo que aún no se ha construido. */
export function PaginaProvisional({ titulo, descripcion, etapa, contenido }: Props) {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight text-azul">{titulo}</h1>
      <p className="mt-1 text-sm text-gris">{descripcion}</p>

      <section className="mt-6 rounded-xl bg-white p-6 shadow-sm">
        <span className="inline-block rounded-full bg-rosado px-3 py-1 text-xs font-medium text-azul-oscuro">
          Pendiente · Etapa {etapa}
        </span>
        <p className="mt-4 text-sm font-medium">Este módulo incluirá:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-tinta/80">
          {contenido.map((linea) => (
            <li key={linea}>{linea}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}
