import { describe, expect, it } from 'vitest'
import {
  ajustar,
  aplicarIvaSugerido,
  aplicarRcv,
  calcular,
  editarFila,
  leerMonto,
  mensajeCliente,
  nuevaProyeccion,
  type Proyeccion,
} from './calculos'
import { detectarTipo, elegirArchivosRcv, numeroCsv, parsearCsv, periodoEnNombre, procesarRcv, rutEnNombre } from './rcv'

// CSV FICTICIOS con el formato de encabezados del SII. Ningún dato es real.
const ENC_VENTAS =
  'Nro;Tipo Doc;Tipo Venta;Rut cliente;Razon Social;Folio;Fecha Docto;Fecha Recepcion;Fecha Acuse Recibo;Fecha Reclamo;Monto Exento;Monto Neto;Monto IVA;Monto total;IVA Retenido Total;IVA Retenido Parcial;IVA no retenido;IVA propio;IVA Terceros;RUT Emisor Liquid. Factura;Neto Comision Liquid. Factura;Exento Comision Liquid. Factura;IVA Comision Liquid. Factura;IVA fuera de plazo;Tipo Docto. Referencia;Folio Docto. Referencia;Num. Ident. Receptor Extranjero;Nacionalidad Receptor Extranjero;Credito empresa constructora;Impto. Zona Franca (Ley 18211);Garantia Dep. Envases;Indicador Venta sin Costo;Indicador Servicio Periodico;Monto No facturable;Total Monto Periodo;Venta Pasajes Transporte Nacional;Venta Pasajes Transporte Internacional;Numero Interno;Codigo Sucursal;NCE o NDE sobre Fact. de Compra;Codigo Otro Imp.;Valor Otro Imp.;Tasa Otro Imp.'
const ENC_COMPRAS =
  'Nro;Tipo Doc;Tipo Compra;RUT Proveedor;Razon Social;Folio;Fecha Docto;Fecha Recepcion;Fecha Acuse;Monto Exento;Monto Neto;Monto IVA Recuperable;Monto Iva No Recuperable;Codigo IVA No Rec.;Monto Total;Monto Neto Activo Fijo;IVA Activo Fijo;IVA uso Comun;Impto. Sin Derecho a Credito;IVA No Retenido;Tabacos Puros;Tabacos Cigarrillos;Tabacos Elaborados;NCE o NDE sobre Fact. de Compra;Codigo Otro Impuesto;Valor Otro Impuesto;Tasa Otro Impuesto'

/** tipo, razón, exento, neto, iva, total, retTotal, retParcial, noRetenido */
const venta = (t: number, razon: string, ex: number, neto: number, iva: number, total: number, rt = 0, rp = 0, nr = 0) =>
  `1;${t};Del Giro;11111111-1;${razon};1;01/11/2026;;;;${ex};${neto};${iva};${total};${rt};${rp};${nr};0;0;-;0;0;0;0;;;;;0;;0;0;0;0;0;;;;;;;;`
/** tipo, razón, exento, neto, ivaRecuperable, total, noRetenido ('' = celda vacía) */
const compra = (t: number, razon: string, ex: number, neto: number, iva: number, total: number, nr: number | '' = 0, sobreFc = 0) =>
  `1;${t};Del Giro;22222222-2;${razon};1;01/11/2026;;;${ex};${neto};${iva};;;${total};;;;;${nr};;;;${sobreFc};;;`

const leer = (tipo: 'VENTAS' | 'COMPRAS', lineas: string[]) =>
  procesarRcv(tipo, parsearCsv([tipo === 'VENTAS' ? ENC_VENTAS : ENC_COMPRAS, ...lineas].join('\r\n')))

const base = () => nuevaProyeccion({ honorarios: 80000, cuotaConvenio: 40000, tasaPpm: 0.5 })
const cargar = (ventas: string[], compras: string[], p: Proyeccion = base()) =>
  aplicarRcv(p, [leer('VENTAS', ventas), leer('COMPRAS', compras)], ['v.csv', 'c.csv'])

describe('lectura de CSV', () => {
  it('interpreta números con y sin separadores', () => {
    expect(numeroCsv('1.234.567')).toBe(1234567)
    expect(numeroCsv('1.234.567,5')).toBe(1234567.5)
    expect(numeroCsv('372400')).toBe(372400)
    expect(numeroCsv('')).toBe(0)
  })

  it('reconoce el tipo de registro, el RUT y el período del archivo', () => {
    expect(detectarTipo('x.csv', parsearCsv(ENC_VENTAS))).toBe('VENTAS')
    expect(detectarTipo('x.csv', parsearCsv(ENC_COMPRAS))).toBe('COMPRAS')
    expect(rutEnNombre('RCV_COMPRA_REGISTRO_11111111-1_202611.csv')).toBe('11111111')
    expect(periodoEnNombre('RCV_VENTA_11111111-1_202611.csv')).toBe('202611')
  })

  it('usa los montos informados, sin recalcular el IVA al 19 %', () => {
    // Factura con impuesto específico: el total no es neto + IVA y el IVA no es exactamente 19 %.
    const r = leer('COMPRAS', [compra(33, 'Combustibles Ficticios', 0, 43310, 8229, 45561)])
    expect(r.filas.factura).toEqual({ exento: 0, neto: 43310, iva: 8229, total: 45561 })
  })

  it('ubica las columnas por nombre aunque cambien de posición', () => {
    const csv = 'Tipo Doc;Monto IVA Recuperable;Monto Neto;Nro;Monto Total;Razon Social;RUT Proveedor;Monto Exento;IVA No Retenido\n33;1900;10000;1;11900;Proveedor X;2-7;0;0'
    // «Tipo Doc» sigue en la segunda columna en el formato real; aquí se fuerza con una columna previa.
    const filas = parsearCsv(csv).map((f) => ['', ...f])
    filas[0][0] = 'Extra'
    expect(procesarRcv('COMPRAS', filas).filas.factura).toEqual({ exento: 0, neto: 10000, iva: 1900, total: 11900 })
  })

  it('separa 33 de 46 y avisa de los códigos que no reconoce', () => {
    const r = leer('COMPRAS', [
      compra(33, 'A', 0, 100000, 19000, 119000),
      compra(46, 'B', 0, 200000, 38000, 238000),
      compra(914, 'Aduana', 0, 50000, 9500, 59500),
    ])
    expect(r.filas.factura?.iva).toBe(19000)
    expect(r.filas.fcompra?.iva).toBe(38000)
    expect(r.documentos).toBe(2)
    expect(r.avisos.join(' ')).toContain('914 (1)')
  })
})

describe('ventas afectas, exentas y notas', () => {
  const p = cargar(
    [
      venta(33, 'Cliente A', 0, 1000000, 190000, 1190000),
      venta(34, 'Cliente B', 300000, 0, 0, 300000),
      venta(61, 'Cliente A', 0, 200000, 38000, 238000),
      venta(56, 'Cliente A', 0, 50000, 9500, 59500),
    ],
    [compra(33, 'Proveedor', 0, 400000, 76000, 476000), compra(61, 'Proveedor', 0, 100000, 19000, 119000), compra(34, 'Arriendo', 150000, 0, 0, 150000)],
  )
  const r = calcular(p)

  it('la nota de crédito resta y la de débito suma', () => {
    expect(r.ivaDebito).toBe(190000 - 38000 + 9500)
    expect(r.totalCompras.iva).toBe(76000 - 19000)
    expect(r.impuesto).toBe(161500 - 57000)
  })

  it('el PPM considera afectos y exentos, netos de notas de crédito, una sola vez', () => {
    expect(r.calculado.basePpm).toBe(1000000 + 300000 - 200000 + 50000)
    expect(r.valor.ppm).toBe(5750)
  })

  it('la recomendación es el impuesto dividido por 0,19', () => {
    expect(r.recomendado).toBeCloseTo(104500 / 0.19, 5)
  })

  it('compone impuesto a pagar y total general', () => {
    expect(r.imptoAPagar).toBe(104500 + 5750)
    expect(r.total).toBe(104500 + 5750 + 80000 + 40000)
  })
})

describe('remanente anterior', () => {
  it('con remanente no hay IVA a pagar, pero sí las demás obligaciones', () => {
    let p = cargar([venta(33, 'Cliente', 0, 500000, 95000, 595000)], [compra(33, 'Proveedor', 0, 300000, 57000, 357000)])
    p = { ...p, manual: { ...p.manual, remanenteAnterior: 100000, cotizaciones: 60000 } }
    const r = calcular(p)
    expect(r.impuesto).toBe(95000 - 57000 - 100000)
    expect(r.esRemanente).toBe(true)
    expect(r.recomendado).toBe(0)
    expect(r.imptoAPagar).toBe(2500)
    expect(r.total).toBe(2500 + 60000 + 80000 + 40000)
    expect(mensajeCliente(r)).toContain('remanente de crédito fiscal a favor*\n$ 62.000')
  })
})

describe('factura de compra electrónica (46)', () => {
  it('emitida con retención total: crédito una vez y todo el IVA como retenido por pagar', () => {
    const p = cargar([venta(33, 'Cliente', 0, 1000000, 190000, 1190000)], [compra(46, 'Vendedor sin giro', 0, 200000, 38000, 238000, 0)])
    const r = calcular(p)
    expect(r.ivaCredito).toBe(38000)
    expect(r.valor.ivaRetenido).toBe(38000)
    expect(r.impuesto).toBe(152000)
    expect(r.imptoAPagar).toBe(152000 + 38000 + 5000)
  })

  it('emitida con retención parcial: solo se entera la parte retenida', () => {
    const r = leer('COMPRAS', [compra(46, 'Vendedor', 0, 200000, 38000, 238000, 22000)])
    expect(r.ivaRetenido).toBe(16000)
    expect(r.filas.fcompra?.iva).toBe(38000)
  })

  it('la retención se paga aunque el período termine con remanente', () => {
    const r = calcular(cargar([], [compra(46, 'Vendedor', 0, 200000, 38000, 238000, 0)]))
    expect(r.esRemanente).toBe(true)
    expect(r.imptoAPagar).toBe(38000)
  })

  it('sin datos de retención en el CSV no inventa un monto y pide revisión manual', () => {
    const r = leer('COMPRAS', [compra(46, 'Vendedor', 0, 200000, 38000, 238000, '')])
    expect(r.ivaRetenido).toBe(0)
    expect(r.avisos.join(' ')).toContain('ingresa a mano el IVA retenido')
  })

  it('un valor digitado reemplaza al calculado y un CSV nuevo reemplaza al digitado', () => {
    let p = cargar([], [compra(46, 'Vendedor', 0, 200000, 38000, 238000, 0)])
    p = ajustar(p, 'ivaRetenido', 30000)
    expect(calcular(p).valor.ivaRetenido).toBe(30000)
    p = aplicarRcv(p, [leer('COMPRAS', [compra(46, 'Vendedor', 0, 100000, 19000, 119000, 0)])], ['c.csv'])
    expect(calcular(p).valor.ivaRetenido).toBe(19000)
  })

  it('recibida en ventas: con retención total no genera débito; con parcial, solo lo no retenido', () => {
    const total = leer('VENTAS', [venta(46, 'Comprador', 0, 500000, 95000, 595000, 95000, 0, 0)])
    expect(total.filas.fcompra).toEqual({ exento: 0, neto: 500000, iva: 0, total: 595000 })
    const parcial = leer('VENTAS', [venta(46, 'Comprador', 0, 500000, 95000, 595000, 0, 40000, 55000)])
    expect(parcial.filas.fcompra?.iva).toBe(55000)
    // El neto igual forma parte de los ingresos para el PPM.
    expect(calcular(cargar([venta(46, 'Comprador', 0, 500000, 95000, 595000, 95000)], [])).calculado.basePpm).toBe(500000)
  })

  it('una nota de crédito sobre factura de compra rebaja crédito y retención juntos', () => {
    const r = leer('COMPRAS', [compra(46, 'Vendedor', 0, 200000, 38000, 238000, 0), compra(61, 'Vendedor', 0, 50000, 9500, 59500, 0, 1)])
    expect(r.ivaRetenido).toBe(28500)
    expect((r.filas.fcompra?.iva ?? 0) + (r.filas.nc?.iva ?? 0)).toBe(28500)
  })
})

describe('edición', () => {
  it('al digitar un neto afecto se calculan el IVA al 19 % y el total', () => {
    const p = editarFila(base(), 'ventas', 'comprobante', 'neto', 100000)
    const f = p.ventas.find((x) => x.clave === 'comprobante')!
    expect([f.neto, f.iva, f.total]).toEqual([100000, 19000, 119000])
    expect(calcular(p).ivaDebito).toBe(19000)
  })

  it('el total conserva otros impuestos del CSV al recalcular el IVA', () => {
    // Factura con impuesto específico: total 45.561 no es neto + IVA.
    let p = cargar([], [compra(33, 'Combustibles', 0, 43310, 8229, 45561)])
    p = editarFila(p, 'compras', 'factura', 'neto', 53310)
    const f = p.compras.find((x) => x.clave === 'factura')!
    expect([f.neto, f.iva, f.total]).toEqual([53310, 10129, 45561 + 10000 + (10129 - 8229)])
  })

  it('IVA y total se pueden editar por separado sin cambiar el neto', () => {
    let p = editarFila(base(), 'ventas', 'factura', 'neto', 100000)
    p = editarFila(p, 'ventas', 'factura', 'iva', 18500)
    let f = p.ventas.find((x) => x.clave === 'factura')!
    expect([f.neto, f.iva, f.total]).toEqual([100000, 18500, 118500])
    p = editarFila(p, 'ventas', 'factura', 'total', 120000)
    f = p.ventas.find((x) => x.clave === 'factura')!
    expect([f.neto, f.iva, f.total]).toEqual([100000, 18500, 120000])
  })

  it('las notas de crédito restan y las de débito suman también al digitarlas', () => {
    let p = editarFila(base(), 'ventas', 'nc', 'neto', -50000)
    p = editarFila(p, 'ventas', 'nd', 'neto', 20000)
    expect(calcular(p).ivaDebito).toBe(-9500 + 3800)
  })

  it('la factura exenta no genera IVA y la factura de compra (46) mantiene el suyo', () => {
    let p = editarFila(base(), 'ventas', 'exenta', 'exento', 300000)
    p = editarFila(p, 'ventas', 'exenta', 'neto', 10000)
    expect(p.ventas.find((x) => x.clave === 'exenta')!.iva).toBe(0)
    p = cargar([], [compra(46, 'Vendedor', 0, 200000, 38000, 238000, 0)])
    p = editarFila(p, 'compras', 'fcompra', 'neto', 300000)
    expect(p.compras.find((x) => x.clave === 'fcompra')!.iva).toBe(38000)
    // Para la 46 el 19 % queda como sugerencia que se aplica a pedido.
    p = aplicarIvaSugerido(p, 'compras', 'fcompra')
    expect(p.compras.find((x) => x.clave === 'fcompra')!.iva).toBe(57000)
  })

  it('la cuota convenio suma al total general sin tocar el impuesto del F29', () => {
    const p = cargar([venta(33, 'Cliente', 0, 1000000, 190000, 1190000)], [])
    const antes = calcular(p)
    const despues = calcular(ajustar(p, 'cuotaConvenio', 90000))
    expect(despues.imptoAPagar).toBe(antes.imptoAPagar)
    expect(despues.impuesto).toBe(antes.impuesto)
    expect(despues.total - antes.total).toBe(50000)
  })

  it('cambiar la tasa recalcula el PPM, salvo que el monto se haya fijado a mano', () => {
    const p = cargar([venta(33, 'Cliente', 0, 1000000, 190000, 1190000)], [])
    expect(calcular({ ...p, tasaPpm: 1 }).valor.ppm).toBe(10000)
    expect(calcular({ ...ajustar(p, 'ppm', 7777), tasaPpm: 1 }).valor.ppm).toBe(7777)
  })

  it('el comprobante digitado a mano sobrevive a la carga del CSV de ventas', () => {
    let p = editarFila(base(), 'ventas', 'comprobante', 'neto', 100000)
    p = aplicarRcv(p, [leer('VENTAS', [venta(33, 'Cliente', 0, 1000, 190, 1190)])], ['v.csv'])
    expect(p.ventas.find((x) => x.clave === 'comprobante')!.neto).toBe(100000)
  })

  it('lee montos escritos con puntos, signo peso o negativos', () => {
    expect(leerMonto('$ 1.234.567')).toBe(1234567)
    expect(leerMonto('-500')).toBe(-500)
    expect(leerMonto('abc')).toBe(0)
  })
})

describe('selección automática de archivos de la carpeta', () => {
  const RUT = '11111111-1'
  const NOV = { anio: 2026, mes: 11 }
  it('usa solo el RUT y período pedidos, y el más reciente si hay duplicados', () => {
    const r = elegirArchivosRcv(
      [
        { nombre: 'RCV_VENTA_11111111-1_202611.csv', modificado: 1 },
        { nombre: 'RCV_VENTA_11111111-1_202611 (1).csv', modificado: 5 },
        { nombre: 'RCV_COMPRA_REGISTRO_11111111-1_202611.csv', modificado: 2 },
        { nombre: 'RCV_COMPRA_PENDIENTE_11111111-1_202611.csv', modificado: 9 },
        { nombre: 'RCV_VENTA_11111111-1_202610.csv', modificado: 9 },
        { nombre: 'RCV_VENTA_22222222-2_202611.csv', modificado: 9 },
        { nombre: 'RCV_VENTA_11111111-1.csv', modificado: 9 },
      ],
      RUT,
      NOV,
    )
    expect(r.elegidos).toEqual(['RCV_VENTA_11111111-1_202611 (1).csv', 'RCV_COMPRA_REGISTRO_11111111-1_202611.csv'])
    expect(r.avisos.join(' ')).toContain('se usó el más reciente: RCV_VENTA_11111111-1_202611 (1).csv')
    expect(r.avisos.join(' ')).toContain('No se usaron (no son el registro de compras): RCV_COMPRA_PENDIENTE')
  })

  it('informa qué archivo falta', () => {
    const r = elegirArchivosRcv([{ nombre: 'RCV_VENTA_11111111-1_202611.csv', modificado: 1 }], RUT, NOV)
    expect(r.elegidos).toEqual(['RCV_VENTA_11111111-1_202611.csv'])
    expect(r.avisos).toEqual(['No se encontró el archivo de compras (registro) del período: RCV_COMPRA_REGISTRO_11111111-1_202611.csv'])
  })
})
