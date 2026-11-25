import { limpiarRut } from '../../lib/formato'
import type { Datos, Empresa } from '../../types/datos'
import { cuotaDeConvenio, type Periodo } from '../obligaciones/calculos'
import { aplicarRcv, nuevaProyeccion, type Proyeccion } from './calculos'
import { detectarTipo, leerTexto, parsearCsv, periodoEnNombre, procesarRcv, rutEnNombre, type ResultadoRcv } from './rcv'

/** Proyección nueva con los valores sugeridos desde Obligaciones, todos editables después. */
export function proyeccionInicial(datos: Datos, empresa: Empresa, periodo: Periodo): Proyeccion {
  const ob = datos.obligaciones.find((o) => o.empresa_id === empresa.id && o.anio === periodo.anio && o.mes === periodo.mes)
  const cargo = ob && datos.cargos.find((c) => c.obligacion_id === ob.id && c.concepto === 'HONORARIOS')
  return nuevaProyeccion({
    // Honorario registrado para el mes en Obligaciones; si no hay, la tarifa de la ficha.
    honorarios: cargo ? cargo.monto : empresa.honorario_mensual,
    // Cuota fija de los convenios vigentes en el período.
    cuotaConvenio: datos.convenios
      .filter((c) => c.empresa_id === empresa.id && cuotaDeConvenio(c, periodo) !== null)
      .reduce((s, c) => s + c.cuota, 0),
    tasaPpm: empresa.tasa_ppm,
  })
}

/** Archivos cuyo nombre indica otro RUT u otro período que los esperados. */
export function archivosAjenos(archivos: File[], empresa: Empresa, periodo: Periodo): string[] {
  const cuerpo = limpiarRut(empresa.rut).slice(0, -1)
  const clave = `${periodo.anio}${String(periodo.mes).padStart(2, '0')}`
  return archivos
    .filter((a) => {
      const rut = rutEnNombre(a.name)
      const per = periodoEnNombre(a.name)
      return (rut && cuerpo && rut !== cuerpo) || (per && per !== clave)
    })
    .map((a) => a.name)
}

/** Lee y clasifica los CSV, y devuelve la proyección actualizada. */
export async function cargarRcv(p: Proyeccion, archivos: File[]): Promise<{ proyeccion: Proyeccion; ventas: number; compras: number }> {
  const resultados: ResultadoRcv[] = []
  const sinTipo: string[] = []
  for (const archivo of archivos) {
    const filas = parsearCsv(await leerTexto(archivo))
    const tipo = detectarTipo(archivo.name, filas)
    if (!tipo) sinTipo.push(archivo.name)
    else resultados.push(procesarRcv(tipo, filas))
  }
  if (!resultados.length) throw new Error('Ningún archivo parece un RCV de compras o de ventas del SII.')
  const proyeccion = aplicarRcv(p, resultados, archivos.map((a) => a.name))
  if (sinTipo.length) proyeccion.avisos.push(`No se reconoció como RCV: ${sinTipo.join(', ')}.`)
  return {
    proyeccion,
    ventas: resultados.filter((r) => r.tipo === 'VENTAS').length,
    compras: resultados.filter((r) => r.tipo === 'COMPRAS').length,
  }
}
