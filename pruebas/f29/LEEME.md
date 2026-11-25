# Casos de prueba de la Proyección F29

CSV **ficticios** con el formato del RCV del SII. Los nombres de archivo usan el RUT
de las empresas de prueba de TribuApp y el período noviembre 2026 (`202611`).

Los resultados esperados se calcularon a mano, con tasa PPM 0,3 % y los honorarios
y convenios de los datos de prueba originales. Si cambiaste esos datos en
Obligaciones, usa «Restablecer datos de prueba» o ajusta las casillas.

## Cómo probar

1. Abre **Proyección F29** y deja el período en **Noviembre 2026**.
2. Abre la empresa del caso y pulsa **Cargar CSV del RCV**. Selecciona sus dos archivos a la vez.
3. Compara la determinación con la tabla del caso.

Para probar la búsqueda automática: en el panel, **Configurar carpeta RCV**, elige
esta carpeta y luego usa **Buscar RCV automáticamente** o **Procesar todas**.

## Caso A — Panadería Ficticia Uno SpA (`76000001-9`)

Ventas afectas y exentas, nota de crédito, nota de débito, boleta, y una compra con
impuesto específico (total distinto de neto + IVA).

| Casilla | Esperado |
|---|---|
| IVA débito | $ 275.500 |
| IVA crédito | $ 65.229 |
| Impuesto | $ 210.271 |
| Base PPM | $ 1.750.000 |
| PPM | $ 5.250 |
| Impto. a pagar | $ 215.521 |
| Honorarios | $ 80.000 |
| **Total a pagar** | **$ 295.521** |
| Recomendación | $ 1.106.689 |

Fila «Facturas recibidas (33)»: neto 443.310, IVA 84.229, total 521.561.

## Caso B — Minimarket Prueba Cuatro EIRL (`76003334-0`)

Emite dos facturas de compra (46): una con retención total y otra parcial.

| Casilla | Esperado |
|---|---|
| IVA débito | $ 190.000 |
| IVA con facturas (33) | $ 57.000 |
| IVA facturas de compra (46) | $ 57.000 |
| IVA crédito | $ 114.000 |
| Impuesto | $ 76.000 |
| IVA retenido por pagar | $ 46.000 (38.000 total + 8.000 parcial) |
| PPM | $ 3.000 |
| Impto. a pagar | $ 125.000 |
| Honorarios | $ 70.000 |
| Cuota convenio | $ 40.000 |
| **Total a pagar** | **$ 235.000** |
| Recomendación | $ 400.000 |

Comprobación: cambia la cuota convenio a 90.000. El total sube a $ 285.000 y el
impuesto a pagar sigue en $ 125.000.

## Caso C — Transportes Demo Dos Ltda. (`76001112-6`)

Termina con remanente, pero igual debe enterar la retención de su factura de compra.

| Casilla | Esperado |
|---|---|
| IVA débito | $ 95.000 |
| IVA crédito | $ 171.000 |
| Remanente | -$ 76.000 |
| IVA retenido por pagar | $ 19.000 |
| PPM | $ 1.500 |
| Impto. a pagar | $ 20.500 |
| Honorarios | $ 150.000 |
| **Total a pagar** | **$ 170.500** |
| Recomendación | $ 0 |

El mensaje al cliente debe ser el de remanente. Comprobación: escribe 24.000 en
«Rem. mes anterior»; el remanente pasa a -$ 100.000 y el total no cambia.

## Caso D — Consultora Ejemplo Tres SpA (`76002223-3`)

Recibe dos facturas de compra (le retienen el IVA): una total y otra parcial.

| Casilla | Esperado |
|---|---|
| IVA no retenido en facturas de compra (46) | $ 22.000 |
| IVA débito | $ 22.000 |
| IVA crédito | $ 9.500 |
| Impuesto | $ 12.500 |
| Base PPM | $ 1.500.000 |
| PPM | $ 4.500 |
| Impto. a pagar | $ 17.000 |
| Honorarios | $ 60.000 |
| **Total a pagar** | **$ 77.000** |
| Recomendación | $ 65.789 |

## Otras comprobaciones

- **Edición:** cambia un neto; aparece «IVA 19 %» como sugerencia y el IVA no cambia hasta que la aplicas.
- **Sesión:** ve a otra pantalla y vuelve; la proyección sigue. Recarga la página; se pierde.
- **Archivo ajeno:** carga en una empresa los CSV de otra; debe pedir confirmación.
- **Salidas:** «Copiar mensaje», «Copiar resumen», «Copiar informe» y «Enviar por WhatsApp».
