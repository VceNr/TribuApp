import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { nuevoItem, periodoDeEmision } from '../features/facturacion/calculos'
import { correccionesDeFacturacion } from '../features/obligaciones/servicios'
import { supabaseConfigurado } from '../lib/supabase'
import { TABLAS, TASA_PPM_INICIAL, type Datos } from '../types/datos'
import { repo } from './repositorio'
import { useAviso } from '../lib/avisos'
import { datosFicticios } from './semilla'

const SEMBRADO = 'tribuapp:v1:sembrado'

async function sembrarSiHaceFalta() {
  if (supabaseConfigurado || localStorage.getItem(SEMBRADO)) return
  const d = datosFicticios()
  for (const tabla of TABLAS) await repo.guardar(tabla, d[tabla] as never)
  localStorage.setItem(SEMBRADO, '1')
}

async function cargarTodo(): Promise<Datos> {
  await sembrarSiHaceFalta()
  const filas = await Promise.all(TABLAS.map((t) => repo.listar(t)))
  const datos = Object.fromEntries(TABLAS.map((t, i) => [t, filas[i]])) as Datos
  // Completa campos agregados después de que la fila se guardó (datos de prueba antiguos).
  datos.facturacion_items = datos.facturacion_items.map((f) => nuevoItem(f))
  datos.empresas = datos.empresas.map((e) => ({ ...e, tasa_ppm: e.tasa_ppm ?? TASA_PPM_INICIAL }))
  datos.cargos = datos.cargos.map((c) => ({ ...c, detalle: c.detalle ?? '', monto_servicios: c.monto_servicios ?? 0 }))
  datos.obligaciones = datos.obligaciones.map((o) => {
    // El antiguo estado de cobro «F29 enviado» se separa en cobro «Enviado» + F29 «Enviado».
    const antiguo = (o.estado as string) === 'f29_enviado'
    return {
      ...o,
      estado: antiguo ? 'enviado' : o.estado,
      f29_estado: antiguo ? 'enviado' : (o.f29_estado ?? 'pendiente'),
      f29_fecha: o.f29_fecha ?? null,
      f29_notas: o.f29_notas ?? '',
    }
  })
  datos.servicios = datos.servicios.map((s) => ({
    ...s,
    valor_total: s.valor_total ?? 0,
    checklist: s.checklist ?? {},
    creado_en: s.creado_en ?? s.fecha,
  }))
  // Operación Renta AT 2027 registrada antes de esta regla: su fila de Facturación pasa
  // al mes de la última cuota (solo filas pendientes y sin factura). Se guarda una vez.
  // Servicios con fecha real de emisión en otro mes: pasan al período de esa fecha.
  const porEmision = datos.facturacion_items.flatMap((f) => {
    const p = periodoDeEmision(f)
    return p ? [{ ...f, ...p }] : []
  })
  const corregidas = [...porEmision, ...correccionesDeFacturacion(datos)]
  if (corregidas.length) {
    await repo.guardar('facturacion_items', corregidas)
    const porId = new Map(corregidas.map((f) => [f.id, f]))
    datos.facturacion_items = datos.facturacion_items.map((f) => porId.get(f.id) ?? f)
  }
  return datos
}

const VACIO: Datos = {
  empresas: [],
  obligaciones: [],
  cargos: [],
  pagos: [],
  convenios: [],
  servicios: [],
  servicio_cuotas: [],
  facturacion_items: [],
  facturacion_periodos: [],
  balances: [],
  recordatorios: [],
}

export function useDatos() {
  const consulta = useQuery({ queryKey: ['datos'], queryFn: cargarTodo })
  return {
    datos: consulta.data ?? VACIO,
    cargando: consulta.isPending,
    error: consulta.error,
    /** Cambia cada vez que se recargan los datos; sirve para reiniciar formularios. */
    version: consulta.dataUpdatedAt,
  }
}

export type Ejecutar = (accion: () => Promise<unknown>, mensajeOk?: string) => Promise<boolean>

/** Ejecuta una acción de escritura, recarga los datos y deja un aviso para mostrar. */
export function useEjecutar() {
  const cliente = useQueryClient()
  const [aviso, setAviso] = useAviso()
  const ejecutar = useCallback<Ejecutar>(
    async (accion, mensajeOk = 'Guardado correctamente') => {
      try {
        await accion()
        await cliente.invalidateQueries({ queryKey: ['datos'] })
        setAviso(`✅ ${mensajeOk}`)
        return true
      } catch (e) {
        setAviso(`❌ ${e instanceof Error ? e.message : 'No se pudo completar la operación.'}`)
        return false
      }
    },
    [cliente],
  )
  return { ejecutar, aviso, setAviso }
}

/** Solo modo local: borra los datos de prueba del navegador y vuelve a generarlos. */
export async function restablecerDatosDePrueba() {
  for (const tabla of TABLAS) localStorage.removeItem(`tribuapp:v1:${tabla}`)
  localStorage.removeItem(SEMBRADO)
}
