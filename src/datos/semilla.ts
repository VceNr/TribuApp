import { periodoChile } from '../features/obligaciones/calculos'
import { digitoVerificador } from '../lib/formato'
import type { Cargo, Datos, EstadoF29, EstadoObligacion, Obligacion, Regimen, SituacionIva } from '../types/datos'

/**
 * Empresas y movimientos FICTICIOS para probar en modo local.
 * Ningún dato corresponde a clientes reales.
 */
export function datosFicticios(): Datos {
  const hoy = periodoChile()
  const ahora = new Date().toISOString()
  const periodo = (delta: number) => {
    const i = hoy.anio * 12 + hoy.mes - 1 + delta
    return { anio: Math.floor(i / 12), mes: (i % 12) + 1 }
  }
  const fecha = (delta: number, dia: number) => {
    const p = periodo(delta)
    return `${p.anio}-${String(p.mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
  }
  const id = () => crypto.randomUUID()

  const base: [string, Regimen, SituacionIva, number, string][] = [
    ['Panadería Ficticia Uno SpA', '14d3', 'afecta', 80000, 'Mercado Pago'],
    ['Transportes Demo Dos Ltda.', '14a', 'afecta', 150000, 'Transbank'],
    ['Consultora Ejemplo Tres SpA', '14d8', 'exenta', 60000, ''],
    ['Minimarket Prueba Cuatro EIRL', '14d3', 'mixta', 70000, 'Getnet'],
    ['Agrícola Simulada Cinco Ltda.', 'renta_presunta', 'afecta', 90000, ''],
    ['Servicios Inventados Seis SpA', 'otro', 'exenta', 50000, 'SumUp'],
  ]

  const d: Datos = {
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

  base.forEach(([razon_social, regimen, iva, honorario_mensual, maquina_pago], i) => {
    const cuerpo = String(76000001 + i * 1111)
    const empresa = {
      id: id(),
      rut: `${cuerpo}-${digitoVerificador(cuerpo)}`,
      razon_social,
      regimen,
      iva,
      honorario_mensual,
      tasa_ppm: 0.3,
      activa: true,
      fecha_ingreso: fecha(-6, 1),
      telefono: `90000000${i + 1}`,
      contacto: `Contacto Ficticio ${i + 1}`,
      correo: `empresa${i + 1}@ejemplo.test`,
      comuna: 'Santiago',
      maquina_pago,
      notas: '',
      creado_en: ahora,
    }
    d.empresas.push(empresa)

    for (const delta of [-2, -1, 0]) {
      const p = periodo(delta)
      const estados: EstadoObligacion[] = ['no_enviado', 'enviado', 'enviado']
      const f29: EstadoF29[] = ['pendiente', 'enviado', 'no_corresponde']
      const ob: Obligacion = {
        id: id(),
        empresa_id: empresa.id,
        ...p,
        estado: delta < 0 ? 'enviado' : estados[i % 3],
        f29_estado: delta < 0 ? 'enviado' : f29[i % 3],
        f29_fecha: delta < 0 ? fecha(delta + 1, 15) : null,
        f29_notas: '',
      }
      d.obligaciones.push(ob)
      const cargo = (concepto: string, monto: number, orden: number, dia?: number): Cargo => ({
        id: id(),
        obligacion_id: ob.id,
        concepto,
        monto,
        orden,
        vencimiento: dia ? fecha(delta, dia) : null,
        nota: '',
        detalle: '',
        monto_servicios: 0,
      })
      d.cargos.push(cargo('HONORARIOS', honorario_mensual, 0))
      if (iva !== 'exenta') d.cargos.push(cargo('IMPUESTOS', 120000 + i * 15000, 1, 20))
      if (i % 2 === 0) d.cargos.push(cargo('COTIZACIONES', 45000 + i * 5000, 4, 12))
      if (i === 3 && delta >= -1) d.cargos.push(cargo('CONVENIO', 40000, 6))
    }

    // Pagos: unas empresas al día, otras con abonos parciales, otras sin pagar.
    const pagar = (delta: number, monto: number, glosa: string) =>
      d.pagos.push({
        id: id(),
        empresa_id: empresa.id,
        ...periodo(delta),
        fecha: fecha(delta, 15),
        monto,
        glosa,
        concepto_destino: 'PAGO TODO',
        creado_en: ahora,
      })
    if (i === 0 || i === 2) {
      pagar(-2, 500000, 'Transferencia')
      pagar(-1, 500000, 'Transferencia')
    } else if (i === 1) {
      pagar(-2, 200000, 'Abono')
    } else if (i === 4) {
      pagar(-1, 90000, 'Abono honorarios')
    }
  })

  d.convenios.push({
    id: id(),
    empresa_id: d.empresas[3].id,
    descripcion: 'Convenio TGR ficticio',
    cuota: 40000,
    cuotas_total: 6,
    anio_inicio: periodo(-1).anio,
    mes_inicio: periodo(-1).mes,
    finalizado: false,
  })

  return d
}
