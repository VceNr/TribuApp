export interface ItemNavegacion {
  ruta: string
  titulo: string
  /** Etiqueta corta para la barra inferior del celular. */
  corto: string
  /** Trazo SVG (viewBox 0 0 24 24). */
  icono: string
}

export const NAVEGACION: ItemNavegacion[] = [
  {
    ruta: '/',
    titulo: 'Inicio',
    corto: 'Inicio',
    icono: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10',
  },
  {
    ruta: '/obligaciones',
    titulo: 'Obligación mensual',
    corto: 'Obligación',
    icono: 'M8 4h8M8 4a2 2 0 0 0-2 2v13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V6a2 2 0 0 0-2-2M9 10h6M9 14h6',
  },
  {
    ruta: '/facturacion',
    titulo: 'Facturación mensual',
    corto: 'Facturación',
    icono: 'M6 3.5h12v17l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  },
  {
    ruta: '/f29',
    titulo: 'Proyección F29',
    corto: 'F29',
    icono: 'M5 4h14v16H5zM8.5 8h7M8.5 12h2M13.5 12h2M8.5 16h2M13.5 16h2',
  },
  {
    ruta: '/balances',
    titulo: 'Balances',
    corto: 'Balances',
    icono: 'M12 4v16M6 20h12M5 8h14M5 8l-2.5 6h5zM19 8l-2.5 6h5z',
  },
  {
    ruta: '/proyecciones',
    titulo: 'Proyección Honorarios',
    corto: 'Honorarios',
    icono: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6',
  },
]
