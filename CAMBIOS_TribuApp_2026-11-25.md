# TribuApp — Cambios del 25 de noviembre de 2026

> **Para Claude Code (VS Code).** Este documento describe todos los cambios hechos hoy en TribuApp y trae, al final, el **código final completo** de cada archivo modificado. El objetivo es que la aplicación quede **exactamente igual** a la versión actual.
>
> Trabaja en este orden: lee todo el documento, revisa los archivos actuales del proyecto, aplica los pasos 1 a 6, y termina con la verificación (paso 7). Responde siempre en español.

## Contexto del proyecto

- **TribuApp** es la aplicación interna de la oficina contable **Somos Tributek**. Escribe siempre «Somos Tributek» y «TribuApp», con esas mayúsculas y minúsculas.
- **Stack:** Vite + React 19 + TypeScript, Tailwind v4 (colores en `src/styles/index.css` con `@theme`: `azul`, `azul-oscuro`, `rosado`, `gris-claro`, `gris`, `tinta`), React Router 7, Supabase, PWA, Vitest y oxlint.
- **Colores corporativos:** azul #32508C, rosado #F2D9D0, gris claro #F2F2F2, gris #8C8C8C y blanco #FFFFFF.
- **Datos:** se leen con `useDatos()` (`src/datos/useDatos.ts`). El tipo `Datos` está en `src/types/datos.ts`.
- **Comandos:** `npm test` (vitest run src), `npm run lint` (oxlint src) y `npm run build`.

## Reglas obligatorias

1. Modifica **solo** los archivos que indica este documento. No rediseñes ni alteres otros módulos.
2. **No cambies la base de datos.** Ninguno de estos cambios requiere migraciones, columnas nuevas ni cambios en Supabase.
3. No elimines ni modifiques registros: empresas, obligaciones, pagos, servicios, facturación ni balances.
4. No agregues datos reales ni credenciales al código. No toques `.env.local`.
5. Las carpetas `TRIBUTEK_Gestion_Contable` y `TRIBUTEK_Web_Tools` son solo de referencia: **no las modifiques**.
6. Si un archivo del proyecto es distinto de lo que este documento espera, o falta alguna función que el código final importa, **detente y avísame** antes de inventar algo.

---

## Resumen de cambios

Hoy hubo dos solicitudes.

**A. Ajustes complementarios**
1. Se agrega «Patente comercial» al checklist de Formalización.
2. Proyección F29 excluye a las empresas con IVA exento.
3. Proyección Honorarios se simplifica (sus cálculos y su presentación).
4. Inicio queda solo con dos secciones.

**B. Actualización visual y nuevas funcionalidades**
5. La barra lateral lleva el logo de Somos Tributek.
6. Inicio se rediseña como una agenda de trabajo.
7. Proyección Honorarios suma el simulador de ingresos.
8. Proyección Honorarios suma el desglose por cliente.

En el código final, la solicitud **B** reemplaza y amplía lo que hizo la **A** en Inicio y en Proyección Honorarios. Por eso, para esos módulos basta con dejar los archivos tal como aparecen en el Anexo.

---

## Paso 1 — Checklist de Formalización: «Patente comercial»

**Archivo:** `src/features/obligaciones/calculos.ts`

En `CHECKLIST_SERVICIO`, agrega `'Patente comercial'` como **última** tarea de `Formalización`. Así debe quedar:

```ts
export const CHECKLIST_SERVICIO: Record<string, string[]> = {
  Formalización: [
    'Estatutos',
    'Verificación de representante legal',
    'Inicio de actividades',
    'Clave tributaria',
    'Obtención de e-RUT',
    'Inscripción en Boleta Electrónica',
    'Inscripción en Facturador Electrónico',
    'Modelo de emisión de boletas',
    'Banco',
    'Verificación de actividades',
    'Patente comercial',
  ],
  Modificación: [
    'Confección de documentación',
    'Correo protocolizado',
    'Subir documentación a la plataforma',
    'Firma notario',
    'Modificación ante el SII',
  ],
}
```

- Se usan los mismos estados que en las demás tareas: Pendiente, En proceso, Completado y No corresponde.
- El porcentaje de avance (`avanceServicio`, en `src/features/obligaciones/servicios.ts`) ya lee esta lista, así que la nueva tarea entra sola en el cálculo, y las marcadas «No corresponde» no cuentan. No hay que cambiar nada más.
- Los servicios ya registrados no se modifican: la tarea nueva aparece como pendiente.

## Paso 2 — Proyección F29: excluir empresas con IVA exento

**Archivo:** `src/features/f29/F29Page.tsx`

El listado de empresas muestra solo las activas con IVA **afecto** o **mixto**. El filtro se lee de la clasificación de la ficha (`empresa.iva`), sin filtros manuales, y no se borra ni se modifica ninguna empresa.

Reemplaza la línea que arma la lista de empresas activas por esto:

```tsx
  // Solo empresas afectas o mixtas: las exentas no declaran IVA en el F29. Se lee
  // de la clasificación de la ficha; las exentas siguen en el sistema, solo no aparecen aquí.
  const activas = datos.empresas
    .filter((e) => e.activa && e.iva !== 'exenta')
    .sort((a, b) => a.razon_social.localeCompare(b.razon_social, 'es'))
  const exentas = datos.empresas.filter((e) => e.activa && e.iva === 'exenta').length
```

Debajo del subtítulo del encabezado («Selecciona una empresa y trabaja su proyección mensual. Sin historial.»), agrega esta nota:

```tsx
          {exentas > 0 && (
            <p className="text-xs text-gris">
              Se muestran las empresas con IVA afecto o mixto. {exentas} empresa{exentas === 1 ? '' : 's'} exenta{exentas === 1 ? '' : 's'} no
              aparece{exentas === 1 ? '' : 'n'}.
            </p>
          )}
```

Todo lo demás de Proyección F29 queda igual.

## Paso 3 — Logo de Somos Tributek (archivo de imagen)

Crea `public/logo-somos-tributek.png` a partir del logo original para fondo azul, `LOGO + FRASE AZUL.jpeg` (1600 × 800 px, fondo #32508C), que está en `C:\Users\csepu\Downloads\LOGOS TK\`.

El script hace tres cosas:
1. Recorta el área del logo.
2. La reduce a 600 px de ancho.
3. Vuelve transparente el fondo azul con un algoritmo de «color a transparencia», para que el logo se integre con la barra lateral sin verse como un rectángulo encima.

Ejecútalo en PowerShell desde la raíz del proyecto. Tarda unos segundos.

```powershell
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Bitmap]::FromFile("C:\Users\csepu\Downloads\LOGOS TK\LOGO + FRASE AZUL.jpeg")
$w=600; $h=[int](600*285/1195)
$out = New-Object System.Drawing.Bitmap $w,$h,([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g=[System.Drawing.Graphics]::FromImage($out); $g.InterpolationMode='HighQualityBicubic'
$g.DrawImage($src,(New-Object System.Drawing.Rectangle 0,0,$w,$h),(New-Object System.Drawing.Rectangle 205,245,1195,285),'Pixel'); $g.Dispose(); $src.Dispose()
$bg=@(50,80,140)
for($y=0;$y -lt $h;$y++){ for($x=0;$x -lt $w;$x++){
 $c=$out.GetPixel($x,$y); $ch=@($c.R,$c.G,$c.B); $a=0.0
 for($i=0;$i -lt 3;$i++){ $d=$ch[$i]-$bg[$i]; if($d -gt 0){$t=$d/(255-$bg[$i])}else{$t=(-$d)/$bg[$i]}; if($t -gt $a){$a=$t} }
 if($a -lt 0.08){ $out.SetPixel($x,$y,[System.Drawing.Color]::FromArgb(0,0,0,0)); continue }
 if($a -gt 1){$a=1}
 $n=@(0,0,0); for($i=0;$i -lt 3;$i++){ $v=$bg[$i]+($ch[$i]-$bg[$i])/$a; $n[$i]=[int][Math]::Max(0,[Math]::Min(255,$v)) }
 $out.SetPixel($x,$y,[System.Drawing.Color]::FromArgb([int]($a*255),$n[0],$n[1],$n[2])) } }
$out.Save("$PWD\public\logo-somos-tributek.png",[System.Drawing.Imaging.ImageFormat]::Png); $out.Dispose()
```

El resultado es un PNG de 600 × 143 px con fondo transparente, letras blancas y la «K» y «somos» en rosado. Si el logo original no está en esa ruta, **pídemelo** en vez de dibujar uno.

## Paso 4 — Barra lateral (`src/app/AppLayout.tsx`)

Reemplaza el archivo por la versión del **Anexo**. Los cambios respecto de la versión anterior:

- **Computador:**
  - Arriba va el logo (`/logo-somos-tributek.png`, máximo 188 px de ancho, con sus proporciones).
  - Debajo, «TribuApp» en letra pequeña y discreta: 11 px, mayúsculas espaciadas, blanco al 55%.
- **Menú:** textos e íconos en blanco (las opciones no seleccionadas, al 85%). La opción seleccionada se destaca con un tono más claro (`bg-white/15`).
- **Parte inferior:** el correo y «Cerrar sesión» quedan más pequeños y tenues.
- **Celular:** el encabezado azul muestra el logo (28 px de alto) y «TribuApp» en pequeño.
- Se conservan todos los accesos y la barra inferior del celular.

## Paso 5 — Inicio

**Archivos:** `src/features/inicio/InicioPage.tsx`, `src/features/inicio/calculos.ts` y `src/features/inicio/calculos.test.ts`. Reemplázalos por las versiones del **Anexo**.

**Qué muestra Inicio**
- Inicio tiene **solo dos secciones**: la agenda de vencimientos y los servicios pendientes de facturar.
- **No vuelvas a mostrar** recordatorios, obligaciones sin enviar, el checklist de balances, gráficos ni otros indicadores.
- Esas funciones siguen existiendo en sus módulos. `src/features/inicio/Recordatorios.tsx` **se conserva** aunque no se muestre en Inicio: no lo borres.

**Encabezado**
- El título «Inicio» y la fecha completa en español, en hora de Chile, por ejemplo «Miércoles, 25 de noviembre de 2026» (función `fechaLarga`).
- Una franja horizontal azul con un saludo según la hora de Chile (función `saludo`):
  - de 05:00 a 11:59, «¡Buen día!»;
  - de 12:00 a 19:59, «¡Buenas tardes!»;
  - el resto, «¡Buenas noches!».
- Bajo el saludo, en rosado, el texto «Estas son tus tareas pendientes».
- Como decoración, a la derecha, un monograma TK en SVG muy tenue (15% de opacidad).

**Distribución**
- Dos columnas asimétricas desde el ancho `lg`: `grid-cols-[minmax(0,65fr)_minmax(0,35fr)]`.
- Las columnas usan `items-start`, para que cada tarjeta tenga su propia altura.
- En celular, una sola columna.

**Columna izquierda: «Agenda de vencimientos»**
- Usa la misma lógica de antes: la función `vencimientos()` devuelve los cargos con fecha, con saldo pendiente y de empresas activas, vencidos o dentro de los próximos 30 días.
- La función `agendaDeVencimientos()` los separa en tres grupos:
  - **ATRASADOS:** fondo rosado suave (#FBEDE8), con la cantidad y «N días de atraso».
  - **PARA HOY:** fondo amarillo suave (#FDF6DC).
  - **PRÓXIMOS:** fondo azul grisáceo suave (#EEF1F7), con «Faltan N días».
- **Cada registro** muestra la empresa, el concepto, la fecha de vencimiento y el monto pendiente.
- Cada grupo muestra 6 registros y un botón «Ver los N restantes» o «Mostrar menos».
- En celular, los días y el monto pasan a una segunda línea.
- El enlace «Obligación mensual →» lleva a `/obligaciones`.

**Columna derecha: «Servicios pendientes de facturar»**
- Arriba, un recuadro rosado corporativo con el **total pendiente de facturar** (función `totalPorFacturar()`). Los servicios sin monto no suman: solo se cuentan.
- La lista muestra la empresa, el tipo de servicio (el `tipo` del servicio de origen o, si no lo hay, la glosa), el período (mes y año) y el monto, o «Sin monto».
- El origen es el mismo de antes: los ítems de facturación de tipo `otro`, sin factura y en estado `PENDIENTE`.
- El enlace «Facturación →» lleva a `/facturacion`.

## Paso 6 — Proyección Honorarios

**Archivos de `src/features/proyecciones/`:** `calculos.ts`, `calculos.test.ts`, `GraficoAnual.tsx`, `ProyeccionesPage.tsx`, y los nuevos `Desglose.tsx` y `Simulador.tsx`. Déjalos todos exactamente como en el **Anexo**.

Si existe `src/features/proyecciones/imagen.ts` (la antigua «Descargar imagen»), elimínalo: ya no se usa. Antes de borrarlo, confirma con una búsqueda que nada lo importa.

### 6.1 Qué cuenta como ingreso de Somos Tributek

- **Conceptos que se suman** (`CONCEPTOS_HONORARIOS`, en este orden): HONORARIOS, FORMALIZACION, MODIFICACION, TERMINO DE GIRO, REGULARIZACION, DECLARACION DE RENTA y COBRANZA.
- **Nunca se suman** impuestos, retenciones, cotizaciones, postergaciones ni convenios.
- **Cuotas de servicios:** cada cuota ya está como cargo en la obligación mensual de su mes, así que suma en ese mes, incluso en años siguientes. Nunca se usa el total facturado del servicio.
- **Honorario recurrente:**
  - Desde el mes actual en adelante, si una empresa **activa** con `honorario_mensual > 0` no tiene un cargo HONORARIOS en ese mes, se agrega su honorario como «proyectado».
  - Si ya lo tiene registrado, se usa el registro y no se proyecta nada (sin duplicar).
  - No se proyecta antes de su `fecha_ingreso`.
  - Los meses pasados sin registro no se proyectan.
- **Cada monto** tiene cinco partes: `total = recibido + pendiente + proyectado + simulado`.
  - `recibido` y `pendiente` salen de la asignación de pagos ya existente (`lineasDeEmpresa`).
  - `simulado` es 0 fuera del modo simulación.
- **Fuente única:** cada cifra se calcula a partir de una lista de **registros** (`registrosDelMes`). La tabla, el gráfico y el desglose usan esos mismos registros, así el desglose siempre suma exactamente la cifra seleccionada.

### 6.2 Pantalla (se mantiene la distribución)

- **Encabezado:** título, subtítulo, selector de año y, junto a él, el botón **«Simular ingresos»**.
- **Tres tarjetas:** «Total proyectado {año}» (sin la simulación), «Recibido» y «Por recibir» (pendiente + proyectado).
- **Gráfico de barras apiladas por mes:**
  - recibido en azul #32508C;
  - pendiente de cobro en terracota #C9744F;
  - proyectado en terracota rayado;
  - simulado en verde azulado #2F8F7B con borde punteado.

  Una rebaja simulada se marca rayada sobre la parte superior de la barra. Al hacer clic en una barra se abre el desglose de ese mes.
- **Tabla concepto × mes:**
  - un asterisco (*) terracota marca lo proyectado;
  - en simulación, los montos que incluyen algo simulado van en verde, con un «+».
- **Pie de la tabla:** las filas «Total del mes», «Recibido» y «Por recibir», más la fila «Simulado» en modo simulación.

### 6.3 Desglose interactivo por cliente (`Desglose.tsx`)

Todos los conceptos y montos con valor son botones, con un efecto discreto al pasar el cursor. Al hacer clic se abre una ventana emergente:

| Clic en… | Muestra |
|---|---|
| Nombre de un concepto | Ese concepto durante todo el año |
| Monto mensual de un concepto | Ese concepto en ese mes |
| Total anual de un concepto | Ese concepto durante todo el año |
| Total de un mes (fila «Total del mes») | Todos los ingresos del mes |
| Fila «Recibido» | Solo lo efectivamente recibido (suma `recibido`) |
| Fila «Por recibir» | Pendiente de cobro y proyectado, en dos grupos separados |

**Columnas de la ventana:**
- empresa y RUT;
- concepto, con su detalle debajo;
- período (solo en vistas anuales);
- monto, recibido, saldo y estado.

**Detalle bajo el concepto:**
- en las cuotas de servicios, «Cuota 2 de 4», calculado con `servicio_cuotas` de los servicios de la empresa con ese concepto y mes;
- en los honorarios proyectados, «Honorario mensual proyectado (aún no registrado)».

**Estados:**
- **Recibido**, en verde;
- **Abono parcial**, en amarillo;
- **Pendiente de cobro**, en rosado;
- **Proyectado**, con borde terracota punteado;
- **Simulado**, con borde verde punteado.

**Otros elementos:**
- Un buscador por empresa o RUT, que ignora tildes, puntos y guion.
- Los registros simulados van en un grupo aparte: «Modo simulación · no son clientes ni servicios registrados».
- Abajo, el total destacado sobre fondo rosado. Si hay una búsqueda activa, indica «filtrado (n de m)».
- La ventana se cierra con ✕ o Esc, sin perder el año seleccionado ni la posición de la tabla.

### 6.4 Simulador de ingresos (`Simulador.tsx`)

**Comportamiento general**
- Queda oculto hasta presionar «Simular ingresos».
- Al activarlo aparece un panel con borde verde punteado y la etiqueta **«Modo simulación»**. La misma etiqueta se ve junto al título.
- **Totales del panel:**
  - Proyección original;
  - Diferencia por simulación;
  - Total con simulación.
- **Botones del panel:**
  - **«+ Agregar simulación»**;
  - **«Limpiar simulación»**, que borra los escenarios;
  - **«Salir de simulación»**, que los borra y oculta el panel.
- Cada escenario de la lista se puede **Editar** o **Eliminar**.
- **Formulario:** se abre en una ventana emergente y tiene tres tipos de escenario.
  1. **Clientes nuevos:** referencia opcional, cantidad, honorario mensual por cliente, «Desde» (mes y año) y «Hasta» (opcional, «Sin término» por defecto).
     Ejemplo: 5 clientes × $30.000 desde enero 2027 suman $150.000 cada mes desde enero 2027.
  2. **Aumento o rebaja de honorarios:** referencia, un porcentaje (negativo para una rebaja, mínimo −100), «Desde» y «Hasta». El porcentaje se aplica sobre los honorarios oficiales de cada mes, registrados y proyectados.
  3. **Otros servicios:**
     - **Datos:** el tipo (Formalización, Modificación, Término de giro, Regularización, Declaración de renta / Operación Renta o Cobranza), la referencia, la cantidad, el valor individual, las cuotas (de 1 a 60) y el mes y año de la primera cuota.
     - **Reparto:** las cuotas se reparten en meses consecutivos, aunque pasen al año siguiente. Cada cuota vale `floor(valor / cuotas)`; la diferencia por redondeo queda en la última. El monto mensual es esa cuota por la cantidad.

**Independencia total de los registros oficiales**
- Los escenarios viven solo en el estado de React de `ProyeccionesPage` (`useState`). **Nunca** se guardan en Supabase ni en localStorage.
- No crean empresas, obligaciones, servicios, facturación, pagos ni deudas, y no modifican honorarios.
- Al cambiar de año, la simulación se mantiene. Al limpiar, salir o recargar, desaparece y vuelven los montos originales.

---

## Paso 7 — Verificación

1. `npm test`: deben pasar todas las pruebas (en la versión actual son 109, en 9 archivos).
2. `npm run lint`: sin errores (las advertencias `only-export-components` ya existían).
3. `npm run build`: sin errores.
4. Abre la aplicación con datos ficticios (`npm run dev -- --mode pruebas`, que usa `.env.pruebas`) y revisa:
   - **Barra lateral:** el logo integrado con el fondo azul y «TribuApp» pequeño debajo.
   - **Inicio:** el saludo, los tres grupos de la agenda y el total rosado de servicios por facturar. En celular (375 px), sin desbordes.
   - **Proyección Honorarios:**
     - al hacer clic en «Formalización» de un mes con cuotas aparece «Cuota n de m» y el total coincide con la celda;
     - activa el simulador, agrega «5 clientes × 30.000 desde enero del año siguiente», cambia a ese año y confirma +150.000 por mes;
     - al salir, todo vuelve a los montos originales.
   - **Proyección F29:** las empresas con IVA exento no aparecen.
5. Confirma que no cambió nada fuera de los archivos indicados.

---

# Anexo — Código final completo

Cada archivo debe quedar **idéntico** a lo siguiente. Las rutas son relativas a la raíz del proyecto.

## `src/app/AppLayout.tsx`

````tsx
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
````

## `src/features/inicio/InicioPage.tsx`

````tsx
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { tarjeta } from '../../components/ui'
import { useDatos } from '../../datos/useDatos'
import { formatoCLP, formatoFecha } from '../../lib/formato'
import { MESES, etiquetaConcepto, lineasDeEmpresa, periodoChile } from '../obligaciones/calculos'
import { agendaDeVencimientos, fechaLarga, saludo, totalPorFacturar, resumenInicio, type Vencimiento } from './calculos'

const VISIBLES = 6

const GRUPOS = {
  atrasados: { titulo: 'Atrasados', fondo: 'bg-[#FBEDE8]', punto: 'bg-[#C9744F]', vacio: 'Sin vencimientos atrasados.' },
  hoy: { titulo: 'Para hoy', fondo: 'bg-[#FDF6DC]', punto: 'bg-amber-500', vacio: 'Nada vence hoy.' },
  proximos: { titulo: 'Próximos', fondo: 'bg-[#EEF1F7]', punto: 'bg-azul', vacio: 'Sin vencimientos en los próximos 30 días.' },
} as const

function textoDias(v: Vencimiento) {
  if (v.dias < 0) return `${-v.dias} día${v.dias === -1 ? '' : 's'} de atraso`
  if (v.dias === 0) return 'Vence hoy'
  return v.dias === 1 ? 'Falta 1 día' : `Faltan ${v.dias} días`
}

function GrupoAgenda({ clave, lista }: { clave: keyof typeof GRUPOS; lista: Vencimiento[] }) {
  const [todos, setTodos] = useState(false)
  const g = GRUPOS[clave]
  const visibles = todos ? lista : lista.slice(0, VISIBLES)
  return (
    <section className={`rounded-xl ${g.fondo} p-3`}>
      <h3 className="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-wider text-tinta/80">
        <i className={`size-2 rounded-full ${g.punto}`} aria-hidden="true" />
        {g.titulo}
        <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold normal-case tracking-normal text-tinta/70">{lista.length}</span>
      </h3>
      {lista.length === 0 ? (
        <p className="px-1 pt-2 text-sm text-tinta/50">{g.vacio}</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {visibles.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-white/85 px-3 py-2 text-sm">
              <span className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                <b className="block truncate font-medium">{v.empresa.razon_social}</b>
                <span className="text-xs text-gris">
                  {etiquetaConcepto(v.concepto)} · {formatoFecha(v.fecha)}
                </span>
              </span>
              <span className={`flex-1 text-xs sm:flex-none ${v.dias < 0 ? 'font-medium text-[#9a4f2e]' : 'text-tinta/60'}`}>{textoDias(v)}</span>
              <b className="w-24 text-right tabular-nums">{formatoCLP(v.monto)}</b>
            </li>
          ))}
        </ul>
      )}
      {lista.length > VISIBLES && (
        <button type="button" onClick={() => setTodos(!todos)} className="mt-2 px-1 text-xs text-azul underline">
          {todos ? 'Mostrar menos' : `Ver los ${lista.length - VISIBLES} restantes`}
        </button>
      )}
    </section>
  )
}

function Tarjeta(p: { titulo: string; enlace: string; texto: string; ayuda: string; children: ReactNode }) {
  return (
    <section className={`${tarjeta} p-5`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-azul">{p.titulo}</h2>
          <p className="mt-0.5 text-xs text-gris">{p.ayuda}</p>
        </div>
        <Link to={p.enlace} className="whitespace-nowrap rounded-full px-3 py-1 text-xs text-azul ring-1 ring-azul/20 hover:bg-azul/5">
          {p.texto} →
        </Link>
      </div>
      <div className="mt-4">{p.children}</div>
    </section>
  )
}

/**
 * Inicio: agenda de trabajo. Solo vencimientos y servicios por facturar; lo
 * demás (recordatorios, obligaciones sin enviar, balances) sigue en sus módulos.
 */
export function InicioPage() {
  const { datos, cargando } = useDatos()
  const [ahora] = useState(() => new Date())
  const actual = useMemo(() => periodoChile(ahora), [ahora])
  const lineas = useMemo(() => new Map(datos.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, datos)])), [datos])
  const r = useMemo(() => resumenInicio(datos, lineas, actual), [datos, lineas, actual])
  const agenda = useMemo(() => agendaDeVencimientos(r.vencimientos), [r.vencimientos])
  const porFacturar = useMemo(() => totalPorFacturar(r.porFacturar), [r.porFacturar])
  const tipoServicio = useMemo(() => new Map(datos.servicios.map((s) => [s.id, s.tipo])), [datos.servicios])

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-semibold tracking-tight text-azul">Inicio</h1>
      <p className="text-sm text-gris first-letter:uppercase">
        {fechaLarga(ahora)}
        {cargando && ' · cargando…'}
      </p>

      <header className="relative mt-4 overflow-hidden rounded-2xl bg-azul px-6 py-5 text-white shadow-sm">
        <svg viewBox="0 0 120 80" className="pointer-events-none absolute -right-2 -top-3 h-28 opacity-15" aria-hidden="true">
          <rect x="0" y="6" width="44" height="9" fill="#fff" />
          <rect x="0" y="20" width="44" height="9" fill="#fff" />
          <rect x="15" y="34" width="14" height="44" fill="#fff" />
          <path d="M80 6h22L72 42l30 36H80L50 42z" fill="#F2D9D0" />
        </svg>
        <p className="text-2xl font-semibold tracking-tight">{saludo(ahora)}</p>
        <p className="mt-0.5 text-sm text-rosado">Estas son tus tareas pendientes</p>
      </header>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)]">
        <Tarjeta
          titulo="Agenda de vencimientos"
          enlace="/obligaciones"
          texto="Obligación mensual"
          ayuda="Montos pendientes con fecha de vencimiento: atrasados y los próximos 30 días."
        >
          <div className="space-y-3">
            <GrupoAgenda clave="atrasados" lista={agenda.atrasados} />
            <GrupoAgenda clave="hoy" lista={agenda.hoy} />
            <GrupoAgenda clave="proximos" lista={agenda.proximos} />
          </div>
        </Tarjeta>

        <Tarjeta titulo="Servicios pendientes de facturar" enlace="/facturacion" texto="Facturación" ayuda="Facturación mensual → Otros servicios, todavía sin factura.">
          <div className="rounded-xl bg-rosado px-4 py-3 text-azul-oscuro">
            <p className="text-xs">Total pendiente de facturar</p>
            <p className="text-2xl font-semibold tabular-nums">{formatoCLP(porFacturar.total)}</p>
            <p className="text-xs text-azul-oscuro/70">
              {r.porFacturar.length} servicio{r.porFacturar.length === 1 ? '' : 's'}
              {porFacturar.sinMonto > 0 && ` · ${porFacturar.sinMonto} sin monto (no suman)`}
            </p>
          </div>
          <ul className="mt-3 divide-y divide-black/5 text-sm">
            {r.porFacturar.map((f) => (
              <li key={f.id} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <b className="block truncate font-medium">{f.nombre || 'Sin empresa'}</b>
                  <span className="text-xs text-gris">
                    {(f.servicio_id && tipoServicio.get(f.servicio_id)) || f.glosa || 'Sin glosa'} · {MESES[f.mes - 1]} {f.anio}
                  </span>
                </span>
                <b className={`whitespace-nowrap tabular-nums ${f.monto ? '' : 'text-xs font-normal text-gris'}`}>{f.monto ? formatoCLP(f.monto) : 'Sin monto'}</b>
              </li>
            ))}
            {r.porFacturar.length === 0 && <li className="py-3 text-gris">✓ No hay servicios pendientes de facturar.</li>}
          </ul>
        </Tarjeta>
      </div>
    </div>
  )
}
````

## `src/features/inicio/calculos.ts`

````ts
import type { Datos, Empresa, Recordatorio } from '../../types/datos'
import { checklistCompleto } from '../balances/calculos'
import { estaFacturado } from '../facturacion/calculos'
import {
  estadoEfectivo,
  hoyChile,
  lineasDeDeuda,
  resumenDelMes,
  type Linea,
  type Periodo,
} from '../obligaciones/calculos'

/** Resumen de Inicio: junta lo que cada módulo tiene pendiente. */

export type Urgencia = 'vencido' | 'hoy' | 'pronto' | 'vigente'

/** Días que faltan para una fecha, contados en el calendario (no en horas). */
export function diasHasta(fecha: string, hoy: string): number {
  const dia = (f: string) => Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10))
  return Math.round((dia(fecha) - dia(hoy)) / 86400000)
}

export function urgencia(dias: number): Urgencia {
  if (dias < 0) return 'vencido'
  if (dias === 0) return 'hoy'
  return dias <= 7 ? 'pronto' : 'vigente'
}

export interface Vencimiento {
  id: string
  empresa: Empresa
  concepto: string
  monto: number
  fecha: string
  dias: number
  estado: Urgencia
}

/**
 * Cargos con fecha de vencimiento y saldo pendiente. La fecha es la de cada
 * cargo, editable en la ficha de la empresa, no un día fijo del mes.
 */
export function vencimientos(
  datos: Pick<Datos, 'empresas'>,
  lineasPorEmpresa: Map<string, Linea[]>,
  hoy = hoyChile(),
  /** Horizonte en días: más allá no se muestra. */
  horizonte = 30,
): Vencimiento[] {
  const salida: Vencimiento[] = []
  for (const empresa of datos.empresas) {
    if (!empresa.activa) continue
    for (const l of lineasPorEmpresa.get(empresa.id) ?? []) {
      const fecha = l.cargo.vencimiento
      if (!fecha || l.saldo <= 0) continue
      const dias = diasHasta(fecha, hoy)
      if (dias > horizonte) continue
      salida.push({ id: l.cargo.id, empresa, concepto: l.cargo.concepto, monto: l.saldo, fecha, dias, estado: urgencia(dias) })
    }
  }
  return salida.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.empresa.razon_social.localeCompare(b.empresa.razon_social, 'es'))
}

export interface RecordatorioConEmpresa extends Recordatorio {
  empresa: Empresa | null
  dias: number
  estado: Urgencia
}

export function recordatoriosPendientes(datos: Datos, hoy = hoyChile(), horizonte = 30): RecordatorioConEmpresa[] {
  return datos.recordatorios
    .filter((r) => !r.hecho && diasHasta(r.fecha, hoy) <= horizonte)
    .map((r) => {
      const dias = diasHasta(r.fecha, hoy)
      return { ...r, empresa: datos.empresas.find((e) => e.id === r.empresa_id) ?? null, dias, estado: urgencia(dias) }
    })
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
}

export function resumenInicio(datos: Datos, lineasPorEmpresa: Map<string, Linea[]>, actual: Periodo, hoy = hoyChile()) {
  const activas = datos.empresas.filter((e) => e.activa)

  // Obligaciones del mes que aún no se envían.
  const sinEnviar = activas.filter((e) => {
    const lineas = lineasPorEmpresa.get(e.id) ?? []
    const ob = datos.obligaciones.find((o) => o.empresa_id === e.id && o.anio === actual.anio && o.mes === actual.mes)
    return estadoEfectivo(ob, resumenDelMes(lineas, actual)) === 'no_enviado'
  })

  // Balances del año tributario en curso que no se han comenzado.
  const anioTributario = actual.anio + 1
  // Checklist de balance del año tributario en curso que aún no está completo.
  const checklistPendiente = activas.filter(
    (e) => !checklistCompleto(datos.balances.find((b) => b.empresa_id === e.id && b.anio_tributario === anioTributario)?.checklist),
  )

  // Servicios adicionales registrados que todavía no tienen monto ni factura.
  // Servicios adicionales registrados que todavía no tienen factura.
  const porFacturar = datos.facturacion_items.filter((f) => f.tipo === 'otro' && !estaFacturado(f) && f.estado === 'PENDIENTE')

  const deuda = activas.reduce((s, e) => s + lineasDeDeuda(lineasPorEmpresa.get(e.id) ?? [], actual).reduce((t, l) => t + l.saldo, 0), 0)
  const vence = vencimientos(datos, lineasPorEmpresa, hoy)

  return {
    empresas: activas.length,
    sinEnviar,
    checklistPendiente,
    anioTributario,
    porFacturar,
    deuda,
    vencimientos: vence,
    atrasados: vence.filter((v) => v.estado === 'vencido'),
    recordatorios: recordatoriosPendientes(datos, hoy),
  }
}

// ---------------------------------------------------------------------------
// Agenda de Inicio
// ---------------------------------------------------------------------------

const ZONA = 'America/Santiago'

/** "Miércoles, 25 de noviembre de 2026", en hora de Chile. */
export function fechaLarga(ahora = new Date()): string {
  const t = new Intl.DateTimeFormat('es-CL', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(ahora)
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Saludo según la hora de Chile: mañana de 5 a 12, tarde hasta las 20. */
export function saludo(ahora = new Date()): string {
  const hora = Number(new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', hourCycle: 'h23' }).format(ahora))
  if (hora >= 5 && hora < 12) return '¡Buen día!'
  if (hora >= 12 && hora < 20) return '¡Buenas tardes!'
  return '¡Buenas noches!'
}

/** Separa los vencimientos en atrasados, para hoy y próximos (mismo orden por fecha). */
export function agendaDeVencimientos(lista: Vencimiento[]) {
  return {
    atrasados: lista.filter((v) => v.dias < 0),
    hoy: lista.filter((v) => v.dias === 0),
    proximos: lista.filter((v) => v.dias > 0),
  }
}

/** Total por facturar: los servicios sin monto no suman, solo se cuentan. */
export function totalPorFacturar(items: { monto: number }[]) {
  return {
    total: items.reduce((s, f) => s + (f.monto > 0 ? f.monto : 0), 0),
    sinMonto: items.filter((f) => !(f.monto > 0)).length,
  }
}
````

## `src/features/inicio/calculos.test.ts`

````ts
import { describe, expect, it } from 'vitest'
import type { Cargo, Datos, Empresa, Obligacion } from '../../types/datos'
import { lineasDeEmpresa } from '../obligaciones/calculos'
import { agendaDeVencimientos, diasHasta, fechaLarga, recordatoriosPendientes, resumenInicio, saludo, totalPorFacturar, urgencia, vencimientos } from './calculos'

// Datos ficticios.
const HOY = '2026-11-15'
const ACTUAL = { anio: 2026, mes: 11 }
const empresa = (id: string, extra: Partial<Empresa> = {}): Empresa => ({
  id,
  rut: '',
  razon_social: `Empresa ${id}`,
  regimen: 'otro',
  iva: 'afecta',
  honorario_mensual: 80000,
  tasa_ppm: 0.3,
  activa: true,
  fecha_ingreso: '2026-01-01',
  telefono: '',
  contacto: '',
  correo: '',
  comuna: '',
  maquina_pago: '',
  notas: '',
  creado_en: '',
  ...extra,
})
const ob = (id: string, empresa_id: string, estado: Obligacion['estado'] = 'enviado'): Obligacion => ({
  id,
  empresa_id,
  anio: 2026,
  mes: 11,
  estado,
  f29_estado: 'pendiente',
  f29_fecha: null,
  f29_notas: '',
})
const cargo = (id: string, obligacion_id: string, concepto: string, monto: number, vencimiento: string | null): Cargo => ({
  id,
  obligacion_id,
  concepto,
  monto,
  orden: 0,
  vencimiento,
  nota: '',
  detalle: '',
  monto_servicios: 0,
})

const datos: Datos = {
  empresas: [empresa('a'), empresa('b'), empresa('c', { activa: false })],
  obligaciones: [ob('oa', 'a'), ob('ob', 'b', 'no_enviado'), ob('oc', 'c')],
  cargos: [
    cargo('1', 'oa', 'IMPUESTOS', 200000, '2026-11-20'),
    cargo('2', 'oa', 'COTIZACIONES', 50000, '2026-11-12'),
    cargo('3', 'oa', 'HONORARIOS', 80000, null),
    cargo('4', 'ob', 'IMPUESTOS', 90000, '2026-12-20'),
    cargo('5', 'oc', 'IMPUESTOS', 70000, '2026-11-10'),
  ],
  pagos: [],
  convenios: [],
  servicios: [],
  servicio_cuotas: [],
  facturacion_items: [
    { id: 'f1', anio: 2026, mes: 11, tipo: 'otro', empresa_id: 'a', nombre: 'Empresa a', rut: '', monto: 0, monto_editado: false, glosa: 'FORMALIZACIÓN', numero_factura: '', fecha_factura: null, estado: 'PENDIENTE', factura_anulada: '', numero_nota_credito: '', factura_reemplazo: '', notas: '', servicio_id: 's1', creado_en: '' },
    { id: 'f2', anio: 2026, mes: 11, tipo: 'otro', empresa_id: 'b', nombre: 'Empresa b', rut: '', monto: 150000, monto_editado: true, glosa: 'MODIFICACIÓN', numero_factura: '', fecha_factura: null, estado: 'PENDIENTE', factura_anulada: '', numero_nota_credito: '', factura_reemplazo: '', notas: '', servicio_id: 's2', creado_en: '' },
  ],
  facturacion_periodos: [],
  balances: [{ id: 'b1', empresa_id: 'a', anio_tributario: 2027, checklist: {}, estado: 'EN PROCESO', contenido: { secciones: {}, informacion: '', notas: '', partidas: [] }, utilidad_estimada: null, actualizado_en: '' }],
  recordatorios: [
    { id: 'r1', texto: 'Llamar al contador', fecha: '2026-11-10', empresa_id: 'a', hecho: false, creado_en: '' },
    { id: 'r2', texto: 'Ya hecho', fecha: '2026-11-16', empresa_id: null, hecho: true, creado_en: '' },
    { id: 'r3', texto: 'Muy lejano', fecha: '2027-03-01', empresa_id: null, hecho: false, creado_en: '' },
  ],
}
const lineas = new Map(datos.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, datos)]))

describe('fechas', () => {
  it('cuenta días de calendario y clasifica la urgencia', () => {
    expect(diasHasta('2026-11-20', HOY)).toBe(5)
    expect(diasHasta('2026-11-10', HOY)).toBe(-5)
    expect(diasHasta('2026-12-01', HOY)).toBe(16)
    expect([urgencia(-1), urgencia(0), urgencia(7), urgencia(8)]).toEqual(['vencido', 'hoy', 'pronto', 'vigente'])
  })
})

describe('vencimientos', () => {
  const v = vencimientos(datos, lineas, HOY)

  it('solo cargos con fecha, con saldo y de empresas activas, ordenados por fecha', () => {
    expect(v.map((x) => [x.concepto, x.fecha, x.estado])).toEqual([
      ['COTIZACIONES', '2026-11-12', 'vencido'],
      ['IMPUESTOS', '2026-11-20', 'pronto'],
    ])
  })

  it('deja fuera lo que vence más allá del horizonte', () => {
    expect(vencimientos(datos, lineas, HOY, 60).map((x) => x.fecha)).toContain('2026-12-20')
  })

  it('un cargo pagado desaparece', () => {
    const conPago = new Map(lineas)
    const d = { ...datos, pagos: [{ id: 'p', empresa_id: 'a', anio: 2026, mes: 11, fecha: '2026-11-13', monto: 330000, glosa: '', concepto_destino: 'PAGO TODO', creado_en: '' }] }
    conPago.set('a', lineasDeEmpresa('a', d))
    expect(vencimientos(d, conPago, HOY)).toEqual([])
  })
})

describe('recordatorios', () => {
  it('muestra los pendientes dentro del horizonte, con su empresa', () => {
    const r = recordatoriosPendientes(datos, HOY)
    expect(r.map((x) => [x.id, x.empresa?.razon_social ?? null, x.estado])).toEqual([['r1', 'Empresa a', 'vencido']])
  })
})

describe('resumen', () => {
  const r = resumenInicio(datos, lineas, ACTUAL, HOY)

  it('cuenta empresas activas, obligaciones sin enviar y atrasos', () => {
    expect(r.empresas).toBe(2)
    expect(r.sinEnviar.map((e) => e.id)).toEqual(['b'])
    expect(r.atrasados).toHaveLength(1)
  })

  it('lista los checklist de balance incompletos del año tributario siguiente', () => {
    expect(r.anioTributario).toBe(2027)
    // La empresa a tiene ficha de balance pero su checklist está vacío.
    expect(r.checklistPendiente.map((e) => e.id)).toEqual(['a', 'b'])
  })

  it('cuenta los servicios que aún no tienen factura, tengan o no monto', () => {
    expect(r.porFacturar.map((f) => f.id)).toEqual(['f1', 'f2'])
  })

  it('suma la deuda acumulada', () => {
    expect(r.deuda).toBe(200000 + 50000 + 80000 + 90000)
  })
})

describe('agenda de Inicio', () => {
  it('saluda según la hora de Chile', () => {
    // Chile continental en noviembre: UTC−3.
    expect(saludo(new Date('2026-11-25T12:00:00Z'))).toBe('¡Buen día!')
    expect(saludo(new Date('2026-11-25T18:00:00Z'))).toBe('¡Buenas tardes!')
    expect(saludo(new Date('2026-11-26T01:30:00Z'))).toBe('¡Buenas noches!')
  })

  it('escribe la fecha completa en español', () => {
    expect(fechaLarga(new Date('2026-11-25T15:00:00Z'))).toBe('Miércoles, 25 de noviembre de 2026')
  })

  it('separa atrasados, para hoy y próximos', () => {
    const conHoy = { ...datos, cargos: [...datos.cargos, cargo('6', 'oa', 'RETENCION BOLETAS', 10000, HOY)] }
    const l = new Map(conHoy.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, conHoy)]))
    const a = agendaDeVencimientos(vencimientos(conHoy, l, HOY))
    expect([a.atrasados.length, a.hoy.length, a.proximos.length]).toEqual([1, 1, 1])
    expect(a.atrasados[0].dias).toBe(-3)
  })

  it('el total por facturar no suma los servicios sin monto', () => {
    expect(totalPorFacturar(datos.facturacion_items)).toEqual({ total: 150000, sinMonto: 1 })
  })
})
````

## `src/features/proyecciones/calculos.ts`

````ts
import type { Datos } from '../../types/datos'
import { MESES, conceptoDeServicio, indicePeriodo, type Linea, type Periodo } from '../obligaciones/calculos'

/**
 * Proyección Honorarios: solo los ingresos propios de Somos Tributek, mes a mes.
 *
 * - Se suman únicamente estos conceptos de la obligación mensual. Impuestos,
 *   retenciones, cotizaciones, postergaciones y convenios no son ingresos de la
 *   oficina y no se consideran.
 * - Las cuotas de servicios ya están en la obligación del mes que les toca, así
 *   que un servicio en cuotas suma cada cuota en su mes, nunca su total facturado.
 * - Para los meses desde el actual en adelante, si una empresa activa aún no
 *   tiene honorarios registrados, se proyecta su honorario mensual. Si ya están
 *   registrados, se usa el registro y no se proyecta nada más (sin duplicar).
 * - Las simulaciones solo existen en pantalla: se suman como "simulado" y nunca
 *   se guardan ni tocan los registros oficiales.
 */
export const CONCEPTOS_HONORARIOS = [
  'HONORARIOS',
  'FORMALIZACION',
  'MODIFICACION',
  'TERMINO DE GIRO',
  'REGULARIZACION',
  'DECLARACION DE RENTA',
  'COBRANZA',
] as const

export const esIngresoTributek = (concepto: string) => (CONCEPTOS_HONORARIOS as readonly string[]).includes(concepto)

/** Montos de un concepto en un mes. `recibido + pendiente + proyectado + simulado = total`. */
export interface Monto {
  total: number
  /** Pagado por el cliente. */
  recibido: number
  /** Registrado en la obligación mensual y aún sin pagar. */
  pendiente: number
  /** Honorario estimado con la tarifa actual; no existe aún como cobro. */
  proyectado: number
  /** Agregado por una simulación (puede ser negativo si se simula una rebaja). */
  simulado: number
}

const cero = (): Monto => ({ total: 0, recibido: 0, pendiente: 0, proyectado: 0, simulado: 0 })
const sumar = (a: Monto, b: Monto): Monto => ({
  total: a.total + b.total,
  recibido: a.recibido + b.recibido,
  pendiente: a.pendiente + b.pendiente,
  proyectado: a.proyectado + b.proyectado,
  simulado: a.simulado + b.simulado,
})

/** Total sin simulación. */
export const original = (m: Monto) => m.total - m.simulado
/** Lo que falta por recibir (pendiente de cobro + proyectado). */
export const porRecibir = (m: Monto) => m.pendiente + m.proyectado

const aTexto = (p: Periodo) => `${p.anio}-${String(p.mes).padStart(2, '0')}`

// ---------------------------------------------------------------------------
// Simulación
// ---------------------------------------------------------------------------

export const CONCEPTOS_SIMULABLES = [
  'FORMALIZACION',
  'MODIFICACION',
  'TERMINO DE GIRO',
  'REGULARIZACION',
  'DECLARACION DE RENTA',
  'COBRANZA',
] as const

interface Rango {
  desde: Periodo
  /** Último mes incluido; null = sin término. */
  hasta: Periodo | null
}

/** Clientes nuevos con un honorario mensual. */
export interface EscenarioClientes extends Rango {
  id: string
  tipo: 'clientes'
  referencia: string
  cantidad: number
  honorario: number
}

/** Aumento o rebaja porcentual de los honorarios oficiales del mes. */
export interface EscenarioAjuste extends Rango {
  id: string
  tipo: 'ajuste'
  referencia: string
  porcentaje: number
}

/** Servicios en cuotas (formalización, modificación, etc.). */
export interface EscenarioServicio {
  id: string
  tipo: 'servicio'
  referencia: string
  concepto: string
  cantidad: number
  valor: number
  cuotas: number
  primera: Periodo
}

export type Escenario = EscenarioClientes | EscenarioAjuste | EscenarioServicio

const dentro = (p: Periodo, r: Rango) =>
  indicePeriodo(p) >= indicePeriodo(r.desde) && (!r.hasta || indicePeriodo(p) <= indicePeriodo(r.hasta))

/** Monto de cada cuota de un servicio: la diferencia por redondeo queda en la última. */
export function montoCuota(valor: number, cuotas: number, numero: number): number {
  const n = Math.max(1, Math.round(cuotas) || 1)
  const total = Math.max(0, Math.round(valor) || 0)
  const base = Math.floor(total / n)
  return numero === n ? total - base * (n - 1) : base
}

// ---------------------------------------------------------------------------
// Registros: cada cifra de la tabla es la suma de estos registros
// ---------------------------------------------------------------------------

export type EstadoIngreso = 'recibido' | 'parcial' | 'pendiente' | 'proyectado' | 'simulado'

export const ESTADOS_INGRESO: Record<EstadoIngreso, string> = {
  recibido: 'Recibido',
  parcial: 'Abono parcial',
  pendiente: 'Pendiente de cobro',
  proyectado: 'Proyectado',
  simulado: 'Simulado',
}

export interface Registro extends Monto {
  id: string
  origen: 'oficial' | 'proyectado' | 'simulado'
  nombre: string
  rut: string
  concepto: string
  anio: number
  mes: number
  /** Cuota de servicio, honorario proyectado o descripción de la simulación. */
  detalle: string
  estado: EstadoIngreso
}

type DatosProyeccion = Pick<Datos, 'empresas'> & Partial<Pick<Datos, 'servicios' | 'servicio_cuotas'>>

/** "Cuota 2 de 4" de los servicios de la empresa con ese concepto y mes. */
function textoCuotas(datos: DatosProyeccion, empresaId: string, concepto: string, p: Periodo): string {
  const servicios = (datos.servicios ?? []).filter((s) => s.empresa_id === empresaId && conceptoDeServicio(s.tipo) === concepto)
  const textos: string[] = []
  for (const s of servicios) {
    const cuotas = (datos.servicio_cuotas ?? []).filter((c) => c.servicio_id === s.id)
    for (const c of cuotas.filter((c) => c.anio === p.anio && c.mes === p.mes))
      textos.push(`Cuota ${c.numero} de ${cuotas.length}`)
  }
  return textos.join(' · ')
}

function estadoDe(m: Pick<Monto, 'total' | 'recibido'>): EstadoIngreso {
  if (m.recibido <= 0) return 'pendiente'
  return m.recibido >= m.total ? 'recibido' : 'parcial'
}

/** Registros oficiales y proyectados de un mes (sin simulación). */
function registrosOficiales(datos: DatosProyeccion, lineasPorEmpresa: Map<string, Linea[]>, p: Periodo, actual: Periodo): Registro[] {
  const salida: Registro[] = []
  const vigente = indicePeriodo(p) >= indicePeriodo(actual)

  for (const empresa of datos.empresas) {
    const lineas = (lineasPorEmpresa.get(empresa.id) ?? []).filter((l) => esIngresoTributek(l.cargo.concepto))
    const delMes = lineas.filter((l) => l.anio === p.anio && l.mes === p.mes)
    for (const l of delMes) {
      if (!l.cargo.monto) continue
      const m = { total: l.cargo.monto, recibido: l.pagado, pendiente: l.saldo, proyectado: 0, simulado: 0 }
      const detalle =
        l.cargo.concepto === 'HONORARIOS' ? '' : [textoCuotas(datos, empresa.id, l.cargo.concepto, p), l.cargo.detalle].filter(Boolean).join(' · ')
      salida.push({
        ...m,
        id: l.cargo.id,
        origen: 'oficial',
        nombre: empresa.razon_social,
        rut: empresa.rut,
        concepto: l.cargo.concepto,
        anio: p.anio,
        mes: p.mes,
        detalle,
        estado: estadoDe(m),
      })
    }

    // Honorario recurrente: solo meses actuales o futuros, sin honorarios ya registrados.
    if (!vigente || !empresa.activa || empresa.honorario_mensual <= 0) continue
    if (delMes.some((l) => l.cargo.concepto === 'HONORARIOS')) continue
    const primerHonorario = lineas
      .filter((l) => l.cargo.concepto === 'HONORARIOS' && l.cargo.monto > 0)
      .map(aTexto)
      .sort()[0]
    const inicio = empresa.fecha_ingreso?.slice(0, 7) || primerHonorario || empresa.creado_en?.slice(0, 7)
    if (!inicio || inicio > aTexto(p)) continue
    salida.push({
      total: empresa.honorario_mensual,
      recibido: 0,
      pendiente: 0,
      proyectado: empresa.honorario_mensual,
      simulado: 0,
      id: `proy-${empresa.id}-${aTexto(p)}`,
      origen: 'proyectado',
      nombre: empresa.razon_social,
      rut: empresa.rut,
      concepto: 'HONORARIOS',
      anio: p.anio,
      mes: p.mes,
      detalle: 'Honorario mensual proyectado (aún no registrado)',
      estado: 'proyectado',
    })
  }
  return salida
}

const nombreSimulacion = (e: Escenario) => `Simulación${e.referencia.trim() ? ` · ${e.referencia.trim()}` : ''}`

/** Registros simulados de un mes. El ajuste porcentual se calcula sobre los honorarios oficiales del mes. */
export function registrosSimulados(escenarios: Escenario[], p: Periodo, oficiales: Registro[]): Registro[] {
  const salida: Registro[] = []
  const base = (id: string, concepto: string, monto: number, nombre: string, detalle: string): Registro => ({
    total: monto,
    recibido: 0,
    pendiente: 0,
    proyectado: 0,
    simulado: monto,
    id: `${id}-${aTexto(p)}`,
    origen: 'simulado',
    nombre,
    rut: '',
    concepto,
    anio: p.anio,
    mes: p.mes,
    detalle,
    estado: 'simulado',
  })
  const honorariosOficiales = oficiales.filter((r) => r.concepto === 'HONORARIOS').reduce((s, r) => s + r.total, 0)

  for (const e of escenarios) {
    if (e.tipo === 'clientes') {
      const monto = Math.round(e.cantidad) * Math.round(e.honorario)
      if (!monto || !dentro(p, e)) continue
      const n = Math.round(e.cantidad)
      salida.push(base(e.id, 'HONORARIOS', monto, nombreSimulacion(e), `${n} cliente${n === 1 ? '' : 's'} nuevo${n === 1 ? '' : 's'} × ${Math.round(e.honorario).toLocaleString('es-CL')}`))
    } else if (e.tipo === 'ajuste') {
      const monto = Math.round((honorariosOficiales * e.porcentaje) / 100)
      if (!monto || !dentro(p, e)) continue
      salida.push(base(e.id, 'HONORARIOS', monto, nombreSimulacion(e), `${e.porcentaje > 0 ? 'Aumento' : 'Rebaja'} de ${Math.abs(e.porcentaje)}% sobre honorarios del mes`))
    } else {
      const cuotas = Math.max(1, Math.round(e.cuotas) || 1)
      const numero = indicePeriodo(p) - indicePeriodo(e.primera) + 1
      if (numero < 1 || numero > cuotas) continue
      const cantidad = Math.max(0, Math.round(e.cantidad) || 0)
      const monto = cantidad * montoCuota(e.valor, cuotas, numero)
      if (!monto) continue
      salida.push(
        base(e.id, e.concepto, monto, nombreSimulacion(e), `${cantidad} servicio${cantidad === 1 ? '' : 's'} · Cuota ${numero} de ${cuotas}`),
      )
    }
  }
  return salida
}

/** Todos los registros de un mes: oficiales, proyectados y, si hay, simulados. */
export function registrosDelMes(
  datos: DatosProyeccion,
  lineasPorEmpresa: Map<string, Linea[]>,
  p: Periodo,
  actual: Periodo,
  escenarios: Escenario[] = [],
): Registro[] {
  const oficiales = registrosOficiales(datos, lineasPorEmpresa, p, actual)
  return escenarios.length ? [...oficiales, ...registrosSimulados(escenarios, p, oficiales)] : oficiales
}

function agrupar(registros: Registro[]): Record<string, Monto> {
  const porConcepto: Record<string, Monto> = Object.fromEntries(CONCEPTOS_HONORARIOS.map((c) => [c, cero()]))
  for (const r of registros) {
    const m = porConcepto[r.concepto]
    if (!m) continue
    m.total += r.total
    m.recibido += r.recibido
    m.pendiente += r.pendiente
    m.proyectado += r.proyectado
    m.simulado += r.simulado
  }
  return porConcepto
}

/** Ingresos de Somos Tributek de un mes, por concepto. */
export function ingresosDelMes(
  datos: DatosProyeccion,
  lineasPorEmpresa: Map<string, Linea[]>,
  p: Periodo,
  actual: Periodo,
  escenarios: Escenario[] = [],
): Record<string, Monto> {
  return agrupar(registrosDelMes(datos, lineasPorEmpresa, p, actual, escenarios))
}

export interface MesProyectado {
  mes: number
  nombre: string
  porConcepto: Record<string, Monto>
  total: Monto
  registros: Registro[]
}

/** Los doce meses del año, con totales por concepto, por mes y del año. */
export function proyeccionAnual(
  datos: DatosProyeccion,
  lineasPorEmpresa: Map<string, Linea[]>,
  anio: number,
  actual: Periodo,
  escenarios: Escenario[] = [],
) {
  const meses: MesProyectado[] = MESES.map((nombre, i) => {
    const registros = registrosDelMes(datos, lineasPorEmpresa, { anio, mes: i + 1 }, actual, escenarios)
    const porConcepto = agrupar(registros)
    return { mes: i + 1, nombre, porConcepto, registros, total: Object.values(porConcepto).reduce(sumar, cero()) }
  })
  const conceptos = CONCEPTOS_HONORARIOS.map((concepto) => ({
    concepto,
    total: meses.map((m) => m.porConcepto[concepto]).reduce(sumar, cero()),
  }))
  return {
    meses,
    /** Solo los conceptos con algún monto en el año, en el orden de la lista. */
    conceptos: conceptos.filter((c) => c.total.total !== 0 || c.total.simulado !== 0),
    total: meses.map((m) => m.total).reduce(sumar, cero()),
  }
}

// ---------------------------------------------------------------------------
// Desglose
// ---------------------------------------------------------------------------

/** Qué cifra de la tabla se seleccionó. */
export type Medida = 'total' | 'recibido' | 'porRecibir'

export interface Seleccion {
  /** null = todos los conceptos. */
  concepto: string | null
  /** null = todo el año. */
  mes: number | null
  medida: Medida
}

/** Valor de un registro según la cifra seleccionada. */
export function valorSegun(r: Monto, medida: Medida): number {
  if (medida === 'recibido') return r.recibido
  if (medida === 'porRecibir') return porRecibir(r)
  return r.total
}

/**
 * Registros que componen la cifra seleccionada, ordenados por mes y empresa.
 * La suma de `valorSegun` de estos registros es exactamente la cifra de la tabla.
 */
export function desglose(meses: MesProyectado[], s: Seleccion): Registro[] {
  return meses
    .filter((m) => s.mes === null || m.mes === s.mes)
    .flatMap((m) => m.registros)
    .filter((r) => (s.concepto === null || r.concepto === s.concepto) && valorSegun(r, s.medida) !== 0)
    .sort(
      (a, b) =>
        a.mes - b.mes ||
        Number(a.origen === 'simulado') - Number(b.origen === 'simulado') ||
        a.nombre.localeCompare(b.nombre, 'es') ||
        CONCEPTOS_HONORARIOS.indexOf(a.concepto as never) - CONCEPTOS_HONORARIOS.indexOf(b.concepto as never),
    )
}
````

## `src/features/proyecciones/calculos.test.ts`

````ts
import { describe, expect, it } from 'vitest'
import type { Cargo, Datos, Empresa, Obligacion, Pago } from '../../types/datos'
import { lineasDeEmpresa } from '../obligaciones/calculos'
import { desglose, ingresosDelMes, original, proyeccionAnual, valorSegun, type Escenario, type Seleccion } from './calculos'

// Datos ficticios. Mes actual: noviembre 2026.
const empresa = (id: string, extra: Partial<Empresa> = {}): Empresa => ({
  id,
  rut: '',
  razon_social: `Empresa ${id}`,
  regimen: 'otro',
  iva: 'afecta',
  honorario_mensual: 80000,
  tasa_ppm: 0.3,
  activa: true,
  fecha_ingreso: '2026-01-01',
  telefono: '',
  contacto: '',
  correo: '',
  comuna: '',
  maquina_pago: '',
  notas: '',
  creado_en: '2026-01-01T00:00:00Z',
  ...extra,
})
const ob = (id: string, empresa_id: string, anio: number, mes: number): Obligacion => ({
  id,
  empresa_id,
  anio,
  mes,
  estado: 'enviado',
  f29_estado: 'pendiente',
  f29_fecha: null,
  f29_notas: '',
})
const cargo = (id: string, obligacion_id: string, concepto: string, monto: number, monto_servicios = 0): Cargo => ({
  id,
  obligacion_id,
  concepto,
  monto,
  orden: 0,
  vencimiento: null,
  nota: '',
  detalle: '',
  monto_servicios,
})
const pago = (empresa_id: string, monto: number, concepto_destino = 'PAGO TODO'): Pago => ({
  id: `p-${empresa_id}-${monto}`,
  empresa_id,
  anio: 2026,
  mes: 10,
  fecha: '2026-10-15',
  monto,
  glosa: '',
  concepto_destino,
  creado_en: '',
})

const datos: Datos = {
  empresas: [empresa('a'), empresa('b'), empresa('c', { activa: false }), empresa('d', { fecha_ingreso: '2026-12-01' })],
  obligaciones: [ob('oa10', 'a', 2026, 10), ob('ob10', 'b', 2026, 10), ob('oa12', 'a', 2026, 12), ob('oa01', 'a', 2027, 1)],
  cargos: [
    cargo('1', 'oa10', 'HONORARIOS', 80000),
    cargo('2', 'oa10', 'IMPUESTOS', 200000),
    cargo('3', 'oa10', 'FORMALIZACION', 20000, 20000),
    cargo('4', 'oa10', 'COTIZACIONES', 50000),
    cargo('5', 'ob10', 'HONORARIOS', 60000),
    cargo('6', 'ob10', 'CONVENIO', 40000),
    cargo('7', 'ob10', 'REGULARIZACION', 30000),
    cargo('8', 'ob10', 'POSTERGACION', 90000),
    cargo('9', 'ob10', 'COBRANZA', 10000),
    // Cuotas futuras de un servicio, ya traspasadas a la obligación de su mes.
    cargo('10', 'oa12', 'FORMALIZACION', 20000, 20000),
    cargo('11', 'oa01', 'FORMALIZACION', 20000, 20000),
    cargo('12', 'oa01', 'DECLARACION DE RENTA', 45000, 45000),
  ],
  pagos: [pago('a', 100000), pago('b', 60000, 'HONORARIOS')],
  convenios: [],
  servicios: [],
  servicio_cuotas: [],
  facturacion_items: [],
  facturacion_periodos: [],
  balances: [],
  recordatorios: [],
}
const lineas = new Map(datos.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, datos)]))
const NOV = { anio: 2026, mes: 11 }
const total = (r: ReturnType<typeof ingresosDelMes>) => Object.values(r).reduce((s, m) => s + m.total, 0)

describe('qué cuenta como ingreso de TRIBUTEK', () => {
  const oct = ingresosDelMes(datos, lineas, { anio: 2026, mes: 10 }, NOV)

  it('suma honorarios, cuotas de servicios, regularización y cobranza', () => {
    expect(oct.HONORARIOS.total).toBe(80000 + 60000)
    expect(oct.FORMALIZACION.total).toBe(20000)
    expect(oct.REGULARIZACION.total).toBe(30000)
    expect(oct.COBRANZA.total).toBe(10000)
  })

  it('no considera impuestos, cotizaciones, convenios ni postergaciones', () => {
    expect(total(oct)).toBe(80000 + 60000 + 20000 + 30000 + 10000)
    expect(Object.keys(oct)).not.toContain('IMPUESTOS')
  })

  it('separa lo recibido de lo pendiente según los pagos aplicados', () => {
    // Empresa a: $100.000 pagan honorarios (80.000) y 20.000 de impuestos, no la formalización.
    expect(oct.HONORARIOS).toMatchObject({ recibido: 140000, pendiente: 0, proyectado: 0 })
    expect(oct.FORMALIZACION).toMatchObject({ recibido: 0, pendiente: 20000 })
  })

  it('un mes pasado sin registro no se proyecta', () => {
    expect(total(ingresosDelMes(datos, lineas, { anio: 2026, mes: 9 }, NOV))).toBe(0)
  })
})

describe('proyección de meses futuros', () => {
  it('proyecta honorarios de empresas activas sin honorarios registrados en el mes', () => {
    const nov = ingresosDelMes(datos, lineas, NOV, NOV)
    // a y b: activas desde enero. c está archivada; d ingresa en diciembre.
    expect(nov.HONORARIOS).toMatchObject({ total: 160000, proyectado: 160000, recibido: 0, pendiente: 0 })
  })

  it('suma la cuota futura y además proyecta el honorario, sin duplicar', () => {
    const dic = ingresosDelMes(datos, lineas, { anio: 2026, mes: 12 }, NOV)
    // Diciembre: a tiene registrada solo una cuota de formalización, no honorarios.
    expect(dic.FORMALIZACION).toMatchObject({ total: 20000, pendiente: 20000 })
    expect(dic.HONORARIOS.proyectado).toBe(80000 * 3) // a, b y d (que ingresa ese mes)
  })

  it('un honorario ya registrado reemplaza al proyectado', () => {
    const conHonorario = { ...datos, cargos: [...datos.cargos, cargo('13', 'oa12', 'HONORARIOS', 95000)] }
    const l = new Map(conHonorario.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, conHonorario)]))
    const dic = ingresosDelMes(conHonorario, l, { anio: 2026, mes: 12 }, NOV)
    expect(dic.HONORARIOS).toMatchObject({ total: 95000 + 80000 * 2, pendiente: 95000, proyectado: 80000 * 2 })
  })

  it('las cuotas del año siguiente aparecen en su mes', () => {
    const ene = ingresosDelMes(datos, lineas, { anio: 2027, mes: 1 }, NOV)
    expect(ene.FORMALIZACION.total).toBe(20000)
    expect(ene['DECLARACION DE RENTA'].total).toBe(45000)
  })
})

describe('resumen anual', () => {
  const r = proyeccionAnual(datos, lineas, 2026, NOV)

  it('muestra solo los conceptos con montos, en el orden acordado', () => {
    expect(r.conceptos.map((c) => c.concepto)).toEqual(['HONORARIOS', 'FORMALIZACION', 'REGULARIZACION', 'COBRANZA'])
  })

  it('el total anual cuadra con la suma de los meses y sus partes', () => {
    const oct = 80000 + 60000 + 20000 + 30000 + 10000
    const nov = 160000
    const dic = 20000 + 240000
    expect(r.total.total).toBe(oct + nov + dic)
    expect(r.total.recibido + r.total.pendiente + r.total.proyectado).toBe(r.total.total)
    expect(r.meses[10].total.total).toBe(nov)
  })
})

describe('desglose por cliente', () => {
  const conServicio: Datos = {
    ...datos,
    servicios: [{ id: 's1', empresa_id: 'a', tipo: 'Formalización', fecha: '2026-10-01', estado: 'pendiente', notas: '', valor_total: 60000, checklist: {}, creado_en: '' }],
    servicio_cuotas: [
      { id: 'c1', servicio_id: 's1', numero: 1, anio: 2026, mes: 10, monto: 20000, vencimiento: null },
      { id: 'c2', servicio_id: 's1', numero: 2, anio: 2026, mes: 12, monto: 20000, vencimiento: null },
      { id: 'c3', servicio_id: 's1', numero: 3, anio: 2027, mes: 1, monto: 20000, vencimiento: null },
    ],
  }
  const r = proyeccionAnual(conServicio, lineas, 2026, NOV)
  const suma = (s: Seleccion) => desglose(r.meses, s).reduce((t, x) => t + valorSegun(x, s.medida), 0)

  it('cada cifra de la tabla es exactamente la suma de su desglose', () => {
    for (const m of r.meses) {
      expect(suma({ concepto: null, mes: m.mes, medida: 'total' })).toBe(m.total.total)
      expect(suma({ concepto: null, mes: m.mes, medida: 'recibido' })).toBe(m.total.recibido)
      expect(suma({ concepto: null, mes: m.mes, medida: 'porRecibir' })).toBe(m.total.pendiente + m.total.proyectado)
      for (const c of r.conceptos) expect(suma({ concepto: c.concepto, mes: m.mes, medida: 'total' })).toBe(m.porConcepto[c.concepto].total)
    }
    for (const c of r.conceptos) expect(suma({ concepto: c.concepto, mes: null, medida: 'total' })).toBe(c.total.total)
    expect(suma({ concepto: null, mes: null, medida: 'total' })).toBe(r.total.total)
  })

  it('muestra solo las empresas del concepto y mes, con su número de cuota', () => {
    const d = desglose(r.meses, { concepto: 'FORMALIZACION', mes: 12, medida: 'total' })
    expect(d.map((x) => [x.nombre, x.total, x.detalle, x.estado])).toEqual([['Empresa a', 20000, 'Cuota 2 de 3', 'pendiente']])
  })

  it('distingue recibido, abono parcial, pendiente y proyectado', () => {
    const oct = r.meses[9].registros
    const estados = Object.fromEntries(oct.map((x) => [`${x.nombre} ${x.concepto}`, x.estado]))
    expect(estados['Empresa a HONORARIOS']).toBe('recibido')
    expect(estados['Empresa a FORMALIZACION']).toBe('pendiente')
    const nov = desglose(r.meses, { concepto: 'HONORARIOS', mes: 11, medida: 'total' })
    expect(nov.length).toBe(2)
    expect(nov.every((x) => x.estado === 'proyectado' && x.origen === 'proyectado')).toBe(true)
    // Pago dirigido de 85.000 sobre honorarios de 100.000: abono parcial.
    const parcial = { ...datos, pagos: [pago('a', 85000, 'HONORARIOS')], cargos: datos.cargos.map((c) => (c.id === '1' ? { ...c, monto: 100000 } : c)) }
    const lp = new Map(parcial.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, parcial)]))
    const reg = proyeccionAnual(parcial, lp, 2026, NOV).meses[9].registros.find((x) => x.id === '1')
    expect(reg).toMatchObject({ estado: 'parcial', recibido: 85000, pendiente: 15000 })
  })
})

describe('simulación', () => {
  const clientes: Escenario = { id: 'e1', tipo: 'clientes', referencia: '', cantidad: 5, honorario: 30000, desde: { anio: 2027, mes: 1 }, hasta: null }
  const servicio: Escenario = { id: 'e2', tipo: 'servicio', referencia: 'Campaña', concepto: 'MODIFICACION', cantidad: 2, valor: 100000, cuotas: 3, primera: { anio: 2026, mes: 11 } }
  const ajuste: Escenario = { id: 'e3', tipo: 'ajuste', referencia: '', porcentaje: 10, desde: { anio: 2026, mes: 12 }, hasta: { anio: 2026, mes: 12 } }

  it('sin escenarios, la proyección oficial no cambia', () => {
    expect(proyeccionAnual(datos, lineas, 2026, NOV, [])).toEqual(proyeccionAnual(datos, lineas, 2026, NOV))
  })

  it('5 clientes de $30.000 desde enero 2027 suman $150.000 mensuales desde ese mes', () => {
    const a2026 = proyeccionAnual(datos, lineas, 2026, NOV, [clientes])
    const a2027 = proyeccionAnual(datos, lineas, 2027, NOV, [clientes])
    expect(a2026.total.simulado).toBe(0)
    expect(a2027.meses.map((m) => m.total.simulado)).toEqual(Array(12).fill(150000))
    expect(a2027.meses[0].porConcepto.HONORARIOS.simulado).toBe(150000)
  })

  it('reparte las cuotas de servicios simulados, incluso al año siguiente', () => {
    const a = proyeccionAnual(datos, lineas, 2026, NOV, [servicio])
    const b = proyeccionAnual(datos, lineas, 2027, NOV, [servicio])
    // 100.000 en 3 cuotas: 33.333, 33.333 y 33.334; por 2 servicios.
    expect([a.meses[10].porConcepto.MODIFICACION.simulado, a.meses[11].porConcepto.MODIFICACION.simulado, b.meses[0].porConcepto.MODIFICACION.simulado]).toEqual([66666, 66666, 66668])
    expect(b.meses[1].total.simulado).toBe(0)
    expect(a.total.simulado + b.total.simulado).toBe(200000)
  })

  it('el ajuste porcentual se aplica sobre los honorarios oficiales del mes y respeta el término', () => {
    const a = proyeccionAnual(datos, lineas, 2026, NOV, [ajuste])
    expect(a.meses[11].porConcepto.HONORARIOS.simulado).toBe(24000) // 10% de 240.000
    expect(a.meses[10].total.simulado).toBe(0)
  })

  it('lo simulado se separa de recibido, pendiente y proyectado, y el desglose lo identifica', () => {
    const a = proyeccionAnual(datos, lineas, 2026, NOV, [servicio, ajuste])
    const oficial = proyeccionAnual(datos, lineas, 2026, NOV)
    expect(a.total.recibido).toBe(oficial.total.recibido)
    expect(a.total.pendiente).toBe(oficial.total.pendiente)
    expect(a.total.proyectado).toBe(oficial.total.proyectado)
    expect(original(a.total)).toBe(oficial.total.total)
    const d = desglose(a.meses, { concepto: null, mes: 12, medida: 'total' })
    expect(d.filter((x) => x.origen === 'simulado').map((x) => x.estado)).toEqual(['simulado', 'simulado'])
    expect(d.reduce((s, x) => s + x.total, 0)).toBe(a.meses[11].total.total)
    // "Por recibir" no incluye lo simulado.
    expect(desglose(a.meses, { concepto: null, mes: 12, medida: 'porRecibir' }).some((x) => x.origen === 'simulado')).toBe(false)
  })

  it('no modifica los datos oficiales', () => {
    const copia = JSON.stringify(datos)
    proyeccionAnual(datos, lineas, 2026, NOV, [clientes, servicio, ajuste])
    expect(JSON.stringify(datos)).toBe(copia)
  })
})
````

## `src/features/proyecciones/GraficoAnual.tsx`

````tsx
import { useState } from 'react'
import { formatoCLP } from '../../lib/formato'
import { original, porRecibir, type MesProyectado } from './calculos'

/** Colores validados para daltonismo y contraste (azul de marca + terracota). */
export const COLOR_RECIBIDO = '#32508C'
export const COLOR_POR_RECIBIR = '#C9744F'
/** Lo proyectado usa el mismo terracota con rayas, para distinguirlo sin depender solo del color. */
export const FONDO_PROYECTADO = `repeating-linear-gradient(135deg, ${COLOR_POR_RECIBIR} 0 3px, #ffffff 3px 6px)`
/** Simulación: verde azulado, con borde punteado para no confundirlo con ingresos reales. */
export const COLOR_SIMULADO = '#2F8F7B'
export const FONDO_REBAJA = `repeating-linear-gradient(45deg, ${COLOR_SIMULADO} 0 2px, rgba(255,255,255,.75) 2px 6px)`

interface Props {
  meses: MesProyectado[]
  /** Mes actual dentro del año mostrado (para resaltarlo), o 0 si es otro año. */
  mesActual: number
  simulacion?: boolean
  /** Al hacer clic en una barra. */
  onMes?: (mes: number) => void
}

const ALTO = 190

export type TipoMuestra = 'recibido' | 'pendiente' | 'proyectado' | 'simulado'

export function Muestra({ tipo }: { tipo: TipoMuestra }) {
  const estilo =
    tipo === 'recibido'
      ? { background: COLOR_RECIBIDO }
      : tipo === 'pendiente'
        ? { background: COLOR_POR_RECIBIR }
        : tipo === 'proyectado'
          ? { background: FONDO_PROYECTADO, border: `1px solid ${COLOR_POR_RECIBIR}` }
          : { background: COLOR_SIMULADO, outline: `1px dashed ${COLOR_SIMULADO}`, outlineOffset: 1 }
  return <i className="inline-block size-3 shrink-0 rounded-sm" style={estilo} aria-hidden="true" />
}

/** Ingresos por mes: recibido, pendiente de cobro, proyectado y simulado, apilados. */
export function GraficoAnual({ meses, mesActual, simulacion = false, onMes }: Props) {
  const [sobre, setSobre] = useState<number | null>(null)
  const maximo = Math.max(1, ...meses.map((m) => Math.max(original(m.total), m.total.total)))
  const activo = meses.find((m) => m.mes === sobre)
  const alto = (n: number) => (n > 0 ? Math.max(2, Math.round((n / maximo) * (ALTO - 24))) : 0)

  return (
    <figure>
      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-tinta/80">
        <span className="flex items-center gap-1.5">
          <Muestra tipo="recibido" /> Recibido
        </span>
        <span className="flex items-center gap-1.5">
          <Muestra tipo="pendiente" /> Pendiente de cobro
        </span>
        <span className="flex items-center gap-1.5">
          <Muestra tipo="proyectado" /> Proyectado
        </span>
        {simulacion && (
          <span className="flex items-center gap-1.5 font-medium" style={{ color: COLOR_SIMULADO }}>
            <Muestra tipo="simulado" /> Simulado
          </span>
        )}
        <span className="min-h-4 w-full text-tinta sm:ml-auto sm:w-auto" role="status">
          {activo &&
            `${activo.nombre}: ${formatoCLP(activo.total.total)} · recibido ${formatoCLP(activo.total.recibido)} · por recibir ${formatoCLP(porRecibir(activo.total))}${
              activo.total.simulado ? ` · simulado ${formatoCLP(activo.total.simulado)}` : ''
            }`}
        </span>
      </figcaption>

      <div className="mt-3 flex items-end gap-1 border-b border-black/15 sm:gap-2" style={{ height: ALTO }}>
        {meses.map((m) => {
          const t = m.total
          const reales = [
            { clave: 'recibido', alto: alto(t.recibido), estilo: { background: COLOR_RECIBIDO } },
            { clave: 'pendiente', alto: alto(t.pendiente), estilo: { background: COLOR_POR_RECIBIR } },
            { clave: 'proyectado', alto: alto(t.proyectado), estilo: { background: FONDO_PROYECTADO, border: `1px solid ${COLOR_POR_RECIBIR}` } },
          ].filter((s) => s.alto > 0)
          const altoReal = reales.reduce((s, x) => s + x.alto, 0) + Math.max(0, reales.length - 1) * 2
          const suma = t.simulado > 0 ? alto(t.simulado) : 0
          // Una rebaja simulada se marca sobre la parte superior de la barra real.
          const resta = t.simulado < 0 ? Math.min(altoReal, alto(-t.simulado)) : 0
          let base = 0
          return (
            <div
              key={m.mes}
              tabIndex={0}
              role={onMes ? 'button' : undefined}
              aria-label={`${m.nombre}: total ${formatoCLP(t.total)}, recibido ${formatoCLP(t.recibido)}, pendiente ${formatoCLP(t.pendiente)}, proyectado ${formatoCLP(t.proyectado)}${
                t.simulado ? `, simulado ${formatoCLP(t.simulado)}` : ''
              }`}
              onMouseEnter={() => setSobre(m.mes)}
              onMouseLeave={() => setSobre(null)}
              onFocus={() => setSobre(m.mes)}
              onBlur={() => setSobre(null)}
              onClick={() => onMes?.(m.mes)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onMes && (e.preventDefault(), onMes(m.mes))}
              className={`relative h-full min-w-0 flex-1 rounded-t ${onMes ? 'cursor-pointer' : ''} ${sobre === m.mes ? 'bg-gris-claro' : ''}`}
            >
              <div className="absolute inset-x-0 bottom-0 mx-auto w-3/5 max-w-10">
                {reales.map((s, i) => {
                  const bottom = base
                  base += s.alto + 2
                  return (
                    <span
                      key={s.clave}
                      className={`absolute inset-x-0 ${i === reales.length - 1 && !suma ? 'rounded-t' : ''}`}
                      style={{ bottom, height: s.alto, ...s.estilo }}
                    />
                  )
                })}
                {suma > 0 && (
                  <span
                    className="absolute inset-x-0 rounded-t"
                    style={{ bottom: altoReal + (reales.length ? 2 : 0), height: suma, background: COLOR_SIMULADO, outline: `1px dashed ${COLOR_SIMULADO}`, outlineOffset: 1 }}
                  />
                )}
                {resta > 0 && (
                  <span
                    className="absolute inset-x-0"
                    style={{ bottom: altoReal - resta, height: resta, background: FONDO_REBAJA, outline: `1px dashed ${COLOR_SIMULADO}` }}
                  />
                )}
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-1 flex gap-1 sm:gap-2">
        {meses.map((m) => (
          <span
            key={m.mes}
            className={`min-w-0 flex-1 text-center text-[10px] sm:text-xs ${m.mes === mesActual ? 'font-semibold text-azul' : 'text-gris'}`}
          >
            {m.nombre.slice(0, 3)}
          </span>
        ))}
      </div>
    </figure>
  )
}
````

## `src/features/proyecciones/Desglose.tsx`

````tsx
import { useMemo, useState } from 'react'
import { Modal, campo } from '../../components/ui'
import { formatoCLP, formatoRut, limpiarRut } from '../../lib/formato'
import { MESES, etiquetaConcepto } from '../obligaciones/calculos'
import { ESTADOS_INGRESO, desglose, porRecibir, valorSegun, type EstadoIngreso, type MesProyectado, type Seleccion } from './calculos'
import { COLOR_SIMULADO } from './GraficoAnual'

const COLOR_ESTADO: Record<EstadoIngreso, string> = {
  recibido: 'bg-emerald-100 text-emerald-800',
  parcial: 'bg-amber-100 text-amber-900',
  pendiente: 'bg-rosado text-azul-oscuro',
  proyectado: 'border border-dashed border-[#C9744F] text-[#9a4f2e]',
  simulado: 'border border-dashed border-[#2F8F7B] text-[#1f6b5a]',
}

const MEDIDA = {
  total: 'Total',
  recibido: 'Total recibido',
  porRecibir: 'Total por recibir',
} as const

/** Título de la ventana según lo seleccionado en la tabla. */
function tituloDesglose(s: Seleccion, anio: number) {
  const concepto = s.concepto ? etiquetaConcepto(s.concepto) : 'Todos los ingresos'
  const periodo = s.mes ? `${MESES[s.mes - 1]} ${anio}` : `Año ${anio}`
  const medida = s.medida === 'recibido' ? ' · Recibido' : s.medida === 'porRecibir' ? ' · Por recibir' : ''
  return { titulo: `${concepto}${medida}`, periodo }
}

const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function Desglose({ meses, anio, seleccion, onCerrar }: { meses: MesProyectado[]; anio: number; seleccion: Seleccion; onCerrar: () => void }) {
  const [busqueda, setBusqueda] = useState('')
  const todos = useMemo(() => desglose(meses, seleccion), [meses, seleccion])
  const filtrados = useMemo(() => {
    const q = sinTildes(busqueda.trim())
    const rut = limpiarRut(busqueda)
    if (!q) return todos
    return todos.filter((r) => sinTildes(r.nombre).includes(q) || (rut.length >= 3 && limpiarRut(r.rut).includes(rut)))
  }, [todos, busqueda])

  const { titulo, periodo } = tituloDesglose(seleccion, anio)
  const total = (lista: typeof todos) => lista.reduce((s, r) => s + valorSegun(r, seleccion.medida), 0)
  const oficiales = filtrados.filter((r) => r.origen !== 'simulado')
  const simulados = filtrados.filter((r) => r.origen === 'simulado')
  const verMes = seleccion.mes === null
  const porRecibirMode = seleccion.medida === 'porRecibir'

  const fila = (r: (typeof todos)[number]) => {
    const simulado = r.origen === 'simulado'
    const saldo = r.origen === 'proyectado' ? r.proyectado : simulado ? 0 : r.pendiente
    return (
      <tr key={r.id} className={simulado ? 'bg-[#2F8F7B]/5' : ''}>
        <td className="px-2 py-2">
          <b className="block font-medium" style={simulado ? { color: COLOR_SIMULADO } : undefined}>
            {r.nombre}
          </b>
          <span className="block text-xs text-gris">
            {r.rut ? formatoRut(r.rut) : simulado ? 'No es un cliente registrado' : 'Sin RUT'}
          </span>
        </td>
        <td className="px-2 py-2">
          {etiquetaConcepto(r.concepto)}
          {r.detalle && <span className="block text-xs text-gris">{r.detalle}</span>}
        </td>
        {verMes && <td className="whitespace-nowrap px-2 py-2">{MESES[r.mes - 1].slice(0, 3)} {r.anio}</td>}
        <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">{formatoCLP(r.total)}</td>
        <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">{simulado || r.origen === 'proyectado' ? '—' : formatoCLP(r.recibido)}</td>
        <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">{simulado ? '—' : formatoCLP(saldo)}</td>
        <td className="px-2 py-2">
          <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${COLOR_ESTADO[r.estado]}`}>
            {ESTADOS_INGRESO[r.estado]}
          </span>
        </td>
      </tr>
    )
  }

  const encabezado = (
    <thead>
      <tr className="border-b border-black/10 text-left text-xs text-gris">
        <th className="px-2 py-2 font-medium">Empresa</th>
        <th className="px-2 py-2 font-medium">Concepto</th>
        {verMes && <th className="px-2 py-2 font-medium">Período</th>}
        <th className="px-2 py-2 text-right font-medium">Monto</th>
        <th className="px-2 py-2 text-right font-medium">Recibido</th>
        <th className="px-2 py-2 text-right font-medium">Saldo</th>
        <th className="px-2 py-2 font-medium">Estado</th>
      </tr>
    </thead>
  )

  // En "Por recibir", lo pendiente de cobro y lo proyectado van en grupos separados.
  const grupos = porRecibirMode
    ? [
        { titulo: 'Pendiente de cobro', lista: oficiales.filter((r) => r.origen === 'oficial') },
        { titulo: 'Proyectado (honorarios aún no registrados)', lista: oficiales.filter((r) => r.origen === 'proyectado') },
      ]
    : [{ titulo: '', lista: oficiales }]

  return (
    <Modal titulo={titulo} subtitulo={periodo} onCerrar={onCerrar} ancho="max-w-4xl">
      <input
        type="search"
        className={campo}
        placeholder="Buscar por empresa o RUT"
        aria-label="Buscar por empresa o RUT"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        autoFocus
      />

      <div className="mt-3 max-h-[60vh] overflow-auto">
        <table className="w-full text-sm">
          {encabezado}
          {grupos.map((g) =>
            g.lista.length ? (
              <tbody key={g.titulo || 'oficial'} className="divide-y divide-black/5">
                {g.titulo && (
                  <tr>
                    <td colSpan={verMes ? 7 : 6} className="bg-gris-claro px-2 py-1.5 text-xs font-semibold text-tinta/80">
                      {g.titulo} · {formatoCLP(g.lista.reduce((s, r) => s + porRecibir(r), 0))}
                    </td>
                  </tr>
                )}
                {g.lista.map(fila)}
              </tbody>
            ) : null,
          )}
          {simulados.length > 0 && (
            <tbody className="divide-y divide-black/5">
              <tr>
                <td colSpan={verMes ? 7 : 6} className="px-2 py-1.5 text-xs font-semibold" style={{ color: COLOR_SIMULADO, background: '#2F8F7B14' }}>
                  Modo simulación · no son clientes ni servicios registrados · {formatoCLP(total(simulados))}
                </td>
              </tr>
              {simulados.map(fila)}
            </tbody>
          )}
          {filtrados.length === 0 && (
            <tbody>
              <tr>
                <td colSpan={verMes ? 7 : 6} className="px-2 py-8 text-center text-gris">
                  {todos.length ? 'Ningún registro coincide con la búsqueda.' : 'Sin registros para esta selección.'}
                </td>
              </tr>
            </tbody>
          )}
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rosado px-4 py-3 text-azul-oscuro">
        <span className="text-sm">
          {MEDIDA[seleccion.medida]}
          {busqueda.trim() && filtrados.length !== todos.length && <span className="text-xs"> · filtrado ({filtrados.length} de {todos.length})</span>}
        </span>
        <b className="text-lg tabular-nums">{formatoCLP(total(filtrados))}</b>
      </div>
    </Modal>
  )
}
````

## `src/features/proyecciones/Simulador.tsx`

````tsx
import { useState, type FormEvent } from 'react'
import { Campo, Modal, boton, botonPeligro, botonPrimario, campo, tarjeta } from '../../components/ui'
import { formatoCLP } from '../../lib/formato'
import { MESES, etiquetaConcepto, type Periodo } from '../obligaciones/calculos'
import { sumarMeses } from '../obligaciones/servicios'
import { CONCEPTOS_SIMULABLES, type Escenario, type Monto } from './calculos'
import { COLOR_SIMULADO } from './GraficoAnual'

const textoPeriodo = (p: Periodo) => `${MESES[p.mes - 1]} ${p.anio}`

/** Descripción corta de un escenario para la lista. */
function resumenEscenario(e: Escenario): string {
  if (e.tipo === 'clientes')
    return `${e.cantidad} cliente${e.cantidad === 1 ? '' : 's'} × ${formatoCLP(e.honorario)} mensual = ${formatoCLP(e.cantidad * e.honorario)} desde ${textoPeriodo(e.desde)}${e.hasta ? ` hasta ${textoPeriodo(e.hasta)}` : ''}`
  if (e.tipo === 'ajuste')
    return `${e.porcentaje > 0 ? 'Aumento' : 'Rebaja'} de ${Math.abs(e.porcentaje)}% en honorarios desde ${textoPeriodo(e.desde)}${e.hasta ? ` hasta ${textoPeriodo(e.hasta)}` : ''}`
  const fin = sumarMeses(e.primera, Math.max(1, e.cuotas) - 1)
  return `${etiquetaConcepto(e.concepto)}: ${e.cantidad} × ${formatoCLP(e.valor)} en ${e.cuotas} cuota${e.cuotas === 1 ? '' : 's'} (${textoPeriodo(e.primera)}${e.cuotas > 1 ? ` a ${textoPeriodo(fin)}` : ''})`
}

const TIPOS = { clientes: 'Clientes nuevos', ajuste: 'Aumento o rebaja de honorarios', servicio: 'Otros servicios' } as const

// ---------------------------------------------------------------------------
// Formulario
// ---------------------------------------------------------------------------

function SelectorPeriodo({ valor, onCambio, anios, opcional }: { valor: Periodo | null; onCambio: (p: Periodo | null) => void; anios: number[]; opcional?: boolean }) {
  return (
    <div className="flex gap-2">
      <select
        className={campo}
        aria-label="Mes"
        value={valor?.mes ?? ''}
        onChange={(e) => onCambio(e.target.value ? { anio: valor?.anio ?? anios[1], mes: Number(e.target.value) } : null)}
      >
        {opcional && <option value="">Sin término</option>}
        {MESES.map((m, i) => (
          <option key={m} value={i + 1}>
            {m}
          </option>
        ))}
      </select>
      <select
        className={campo}
        aria-label="Año"
        value={valor?.anio ?? ''}
        disabled={!valor}
        onChange={(e) => valor && onCambio({ ...valor, anio: Number(e.target.value) })}
      >
        {!valor && <option value="">—</option>}
        {anios.map((a) => (
          <option key={a}>{a}</option>
        ))}
      </select>
    </div>
  )
}

const numero = (t: string) => Number(t.replace(/[^\d-]/g, '')) || 0

function FormularioEscenario({
  inicial,
  actual,
  onGuardar,
  onCerrar,
}: {
  inicial: Escenario | null
  actual: Periodo
  onGuardar: (e: Escenario) => void
  onCerrar: () => void
}) {
  const siguiente = sumarMeses(actual, 1)
  const anios = Array.from({ length: 6 }, (_, i) => actual.anio - 1 + i)
  const [tipo, setTipo] = useState<Escenario['tipo']>(inicial?.tipo ?? 'clientes')
  const [referencia, setReferencia] = useState(inicial?.referencia ?? '')
  const [cantidad, setCantidad] = useState(String(inicial && inicial.tipo !== 'ajuste' ? inicial.cantidad : 1))
  const [honorario, setHonorario] = useState(String(inicial?.tipo === 'clientes' ? inicial.honorario : ''))
  const [porcentaje, setPorcentaje] = useState(String(inicial?.tipo === 'ajuste' ? inicial.porcentaje : 10))
  const [desde, setDesde] = useState<Periodo | null>(inicial && inicial.tipo !== 'servicio' ? inicial.desde : inicial?.tipo === 'servicio' ? inicial.primera : siguiente)
  const [hasta, setHasta] = useState<Periodo | null>(inicial && inicial.tipo !== 'servicio' ? inicial.hasta : null)
  const [concepto, setConcepto] = useState(inicial?.tipo === 'servicio' ? inicial.concepto : 'FORMALIZACION')
  const [valor, setValor] = useState(String(inicial?.tipo === 'servicio' ? inicial.valor : ''))
  const [cuotas, setCuotas] = useState(String(inicial?.tipo === 'servicio' ? inicial.cuotas : 1))
  const [error, setError] = useState('')

  function guardar(ev: FormEvent) {
    ev.preventDefault()
    const id = inicial?.id ?? `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const ref = referencia.trim()
    if (!desde) return setError('Indica el mes de inicio.')
    if (hasta && hasta.anio * 12 + hasta.mes < desde.anio * 12 + desde.mes) return setError('El mes de término debe ser posterior al de inicio.')
    const n = Math.round(numero(cantidad))
    if (tipo === 'clientes') {
      const h = numero(honorario)
      if (n <= 0 || h <= 0) return setError('Indica la cantidad de clientes y su honorario mensual.')
      onGuardar({ id, tipo, referencia: ref, cantidad: n, honorario: h, desde, hasta })
    } else if (tipo === 'ajuste') {
      const p = Number(porcentaje.replace(',', '.'))
      if (!p || p < -100) return setError('Indica un porcentaje distinto de 0 (negativo para una rebaja, mínimo −100).')
      onGuardar({ id, tipo, referencia: ref, porcentaje: p, desde, hasta })
    } else {
      const v = numero(valor)
      const c = Math.round(numero(cuotas))
      if (n <= 0 || v <= 0 || c <= 0 || c > 60) return setError('Indica cantidad, valor individual y entre 1 y 60 cuotas.')
      onGuardar({ id, tipo, referencia: ref, concepto, cantidad: n, valor: v, cuotas: c, primera: desde })
    }
  }

  return (
    <Modal titulo={inicial ? 'Editar simulación' : 'Agregar simulación'} subtitulo="Solo para experimentar: no se guarda ni afecta otros módulos." onCerrar={onCerrar}>
      <form onSubmit={guardar} className="grid gap-3">
        {!inicial && (
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-gris-claro p-1 text-sm" role="radiogroup" aria-label="Tipo de simulación">
            {(Object.keys(TIPOS) as (keyof typeof TIPOS)[]).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={tipo === t}
                onClick={() => setTipo(t)}
                className={`rounded-lg px-2 py-2 text-xs sm:text-sm ${tipo === t ? 'bg-white font-semibold text-azul shadow-sm' : 'text-tinta/70'}`}
              >
                {TIPOS[t]}
              </button>
            ))}
          </div>
        )}

        {tipo === 'servicio' && (
          <Campo titulo="Tipo de servicio">
            <select className={campo} value={concepto} onChange={(e) => setConcepto(e.target.value)}>
              {CONCEPTOS_SIMULABLES.map((c) => (
                <option key={c} value={c}>
                  {c === 'DECLARACION DE RENTA' ? 'Declaración de renta / Operación Renta' : etiquetaConcepto(c)}
                </option>
              ))}
            </select>
          </Campo>
        )}

        <Campo titulo="Nombre o referencia (opcional)">
          <input className={campo} value={referencia} onChange={(e) => setReferencia(e.target.value)} placeholder="Ej.: Campaña verano" />
        </Campo>

        {tipo === 'clientes' && (
          <div className="grid grid-cols-2 gap-3">
            <Campo titulo="Cantidad de clientes nuevos">
              <input className={campo} inputMode="numeric" value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
            </Campo>
            <Campo titulo="Honorario mensual por cliente">
              <input className={campo} inputMode="numeric" value={honorario} onChange={(e) => setHonorario(e.target.value)} placeholder="30.000" />
            </Campo>
          </div>
        )}

        {tipo === 'ajuste' && (
          <Campo titulo="Porcentaje (negativo para una rebaja)">
            <input className={campo} inputMode="decimal" value={porcentaje} onChange={(e) => setPorcentaje(e.target.value)} />
            <span className="mt-1 block text-xs text-gris">Se aplica sobre los honorarios oficiales de cada mes (registrados y proyectados).</span>
          </Campo>
        )}

        {tipo === 'servicio' && (
          <div className="grid grid-cols-3 gap-3">
            <Campo titulo="Cantidad">
              <input className={campo} inputMode="numeric" value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
            </Campo>
            <Campo titulo="Valor individual">
              <input className={campo} inputMode="numeric" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="120.000" />
            </Campo>
            <Campo titulo="Cuotas">
              <input className={campo} inputMode="numeric" value={cuotas} onChange={(e) => setCuotas(e.target.value)} />
            </Campo>
          </div>
        )}

        <div className={`grid gap-3 ${tipo === 'servicio' ? '' : 'sm:grid-cols-2'}`}>
          <Campo titulo={tipo === 'servicio' ? 'Mes y año de la primera cuota' : 'Desde'}>
            <SelectorPeriodo valor={desde} onCambio={setDesde} anios={anios} />
          </Campo>
          {tipo !== 'servicio' && (
            <Campo titulo="Hasta (opcional)">
              <SelectorPeriodo valor={hasta} onCambio={setHasta} anios={anios} opcional />
            </Campo>
          )}
        </div>

        {error && <p className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={boton} onClick={onCerrar}>
            Cancelar
          </button>
          <button type="submit" className={botonPrimario}>
            {inicial ? 'Guardar cambios' : 'Agregar'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------

export function PanelSimulacion({
  escenarios,
  setEscenarios,
  total,
  anio,
  actual,
  onSalir,
}: {
  escenarios: Escenario[]
  setEscenarios: (e: Escenario[]) => void
  total: Monto
  anio: number
  actual: Periodo
  onSalir: () => void
}) {
  const [editando, setEditando] = useState<Escenario | 'nuevo' | null>(escenarios.length ? null : 'nuevo')

  return (
    <section className={`${tarjeta} mt-4 border-2 border-dashed p-4`} style={{ borderColor: COLOR_SIMULADO }} aria-label="Simulador de ingresos">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: COLOR_SIMULADO }}>
            <span className="rounded-full px-2 py-0.5 text-xs text-white" style={{ background: COLOR_SIMULADO }}>
              Modo simulación
            </span>
            Simulador de ingresos
          </p>
          <p className="mt-0.5 text-xs text-gris">Nada de esto se guarda ni modifica clientes, obligaciones, servicios, facturación o pagos.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={botonPrimario} style={{ background: COLOR_SIMULADO }} onClick={() => setEditando('nuevo')}>
            + Agregar simulación
          </button>
          <button type="button" className={boton} onClick={() => setEscenarios([])} disabled={!escenarios.length}>
            Limpiar simulación
          </button>
          <button type="button" className={boton} onClick={onSalir}>
            Salir de simulación
          </button>
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <div className="rounded-xl bg-gris-claro px-3 py-2">
          <p className="text-xs text-gris">Proyección original {anio}</p>
          <p className="text-lg font-semibold tabular-nums text-azul">{formatoCLP(total.total - total.simulado)}</p>
        </div>
        <div className="rounded-xl px-3 py-2" style={{ background: '#2F8F7B14' }}>
          <p className="text-xs text-gris">Diferencia por simulación</p>
          <p className="text-lg font-semibold tabular-nums" style={{ color: COLOR_SIMULADO }}>
            {total.simulado > 0 ? '+' : ''}
            {formatoCLP(total.simulado)}
          </p>
        </div>
        <div className="rounded-xl bg-rosado px-3 py-2">
          <p className="text-xs text-azul-oscuro/70">Total con simulación</p>
          <p className="text-lg font-semibold tabular-nums text-azul-oscuro">{formatoCLP(total.total)}</p>
        </div>
      </div>

      {escenarios.length > 0 ? (
        <ul className="mt-3 divide-y divide-black/5 text-sm">
          {escenarios.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-2 py-2">
              <span className="min-w-0 flex-1">
                <b className="block">
                  {TIPOS[e.tipo]}
                  {e.referencia && <span className="font-normal text-gris"> · {e.referencia}</span>}
                </b>
                <span className="text-xs text-tinta/70">{resumenEscenario(e)}</span>
              </span>
              <button type="button" className={`${boton} py-1 text-xs`} onClick={() => setEditando(e)}>
                Editar
              </button>
              <button type="button" className={`${botonPeligro} py-1 text-xs`} onClick={() => setEscenarios(escenarios.filter((x) => x.id !== e.id))}>
                Eliminar
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-gris">Sin simulaciones. Agrega clientes nuevos, un ajuste de honorarios u otros servicios.</p>
      )}

      {editando && (
        <FormularioEscenario
          inicial={editando === 'nuevo' ? null : editando}
          actual={actual}
          onCerrar={() => setEditando(null)}
          onGuardar={(e) => {
            setEscenarios(escenarios.some((x) => x.id === e.id) ? escenarios.map((x) => (x.id === e.id ? e : x)) : [...escenarios, e])
            setEditando(null)
          }}
        />
      )}
    </section>
  )
}
````

## `src/features/proyecciones/ProyeccionesPage.tsx`

````tsx
import { useMemo, useState, type ReactNode } from 'react'
import { Metrica, boton, campoCorto, tarjeta } from '../../components/ui'
import { useDatos } from '../../datos/useDatos'
import { formatoCLP } from '../../lib/formato'
import { etiquetaConcepto, lineasDeEmpresa, periodoChile } from '../obligaciones/calculos'
import { original, porRecibir, proyeccionAnual, type Escenario, type Medida, type Monto, type Seleccion } from './calculos'
import { Desglose } from './Desglose'
import { COLOR_SIMULADO, GraficoAnual, Muestra } from './GraficoAnual'
import { PanelSimulacion } from './Simulador'

const thBase = 'px-2 py-2 text-xs font-medium text-gris'
const th = `${thBase} text-right`
const num = 'whitespace-nowrap px-2 py-2 text-right tabular-nums'
const SIN_ESCENARIOS: Escenario[] = []
const miles = (n: number) => (n ? Math.round(n).toLocaleString('es-CL') : '—')

/** Cifra seleccionable: abre el desglose. Sin monto, se muestra como texto. */
function Cifra({ valor, onAbrir, etiqueta, children }: { valor: number; onAbrir: () => void; etiqueta: string; children: ReactNode }) {
  if (!valor) return <>{children}</>
  return (
    <button
      type="button"
      onClick={onAbrir}
      aria-label={`Ver detalle: ${etiqueta}`}
      title="Ver detalle"
      className="-mx-1 rounded px-1 tabular-nums underline-offset-2 transition-colors hover:bg-azul/10 hover:text-azul hover:underline"
    >
      {children}
    </button>
  )
}

/** Celda del mes: muestra el total y marca lo proyectado (*) y lo simulado (+). */
function Celda({ m, actual, onAbrir, etiqueta }: { m: Monto; actual: boolean; onAbrir: () => void; etiqueta: string }) {
  const notas = [m.proyectado ? `Incluye ${formatoCLP(m.proyectado)} proyectado` : '', m.simulado ? `Incluye ${formatoCLP(m.simulado)} simulado` : '']
    .filter(Boolean)
    .join(' · ')
  return (
    <td className={`${num} ${actual ? 'bg-gris-claro' : ''}`} title={notas || undefined}>
      <Cifra valor={m.total || m.simulado} onAbrir={onAbrir} etiqueta={etiqueta}>
        <span style={m.simulado ? { color: COLOR_SIMULADO, fontWeight: 600 } : undefined}>{miles(m.total)}</span>
        {m.proyectado > 0 && <span className="text-[#C9744F]">*</span>}
        {m.simulado !== 0 && <span style={{ color: COLOR_SIMULADO }}>+</span>}
      </Cifra>
    </td>
  )
}

export function ProyeccionesPage() {
  const { datos, cargando } = useDatos()
  const actual = useMemo(() => periodoChile(), [])
  const [anio, setAnio] = useState(actual.anio)
  // Simulación: solo en memoria, se pierde al salir o recargar.
  const [simulando, setSimulando] = useState(false)
  const [escenarios, setEscenarios] = useState<Escenario[]>([])
  const [seleccion, setSeleccion] = useState<Seleccion | null>(null)

  const lineas = useMemo(() => new Map(datos.empresas.map((e) => [e.id, lineasDeEmpresa(e.id, datos)])), [datos])
  const activos = simulando ? escenarios : SIN_ESCENARIOS
  const p = useMemo(() => proyeccionAnual(datos, lineas, anio, actual, activos), [datos, lineas, anio, actual, activos])
  const anios = [...new Set([actual.anio - 1, actual.anio, actual.anio + 1, actual.anio + 2, ...datos.obligaciones.map((o) => o.anio)])].sort()
  const mesActual = anio === actual.anio ? actual.mes : 0
  const haySimulado = simulando && p.meses.some((m) => m.total.simulado !== 0)

  const abrir = (concepto: string | null, mes: number | null, medida: Medida = 'total') => setSeleccion({ concepto, mes, medida })
  const salir = () => {
    setEscenarios([])
    setSimulando(false)
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight text-azul">
            Proyección Honorarios
            {simulando && (
              <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white" style={{ background: COLOR_SIMULADO }}>
                Modo simulación
              </span>
            )}
          </h1>
          <p className="text-sm text-gris">Ingresos propios de Somos Tributek por mes: lo recibido y lo que esperamos recibir.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm">
            Año{' '}
            <select aria-label="Año" className={campoCorto} value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
              {anios.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          {!simulando && (
            <button type="button" className={boton} onClick={() => setSimulando(true)} style={{ borderColor: COLOR_SIMULADO, color: COLOR_SIMULADO }}>
              Simular ingresos
            </button>
          )}
        </div>
      </div>

      {simulando && (
        <PanelSimulacion escenarios={escenarios} setEscenarios={setEscenarios} total={p.total} anio={anio} actual={actual} onSalir={salir} />
      )}

      <section className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Metrica titulo={`Total proyectado ${anio}`} valor={formatoCLP(original(p.total))} />
        <Metrica titulo="Recibido" valor={formatoCLP(p.total.recibido)} />
        <Metrica titulo="Por recibir" valor={formatoCLP(porRecibir(p.total))} />
      </section>

      <section className={`${tarjeta} mt-4 p-4`}>
        <h2 className="mb-3 text-sm font-semibold text-azul">
          Ingresos por mes{haySimulado && <span style={{ color: COLOR_SIMULADO }}> · con simulación</span>}
        </h2>
        <GraficoAnual meses={p.meses} mesActual={mesActual} simulacion={simulando} onMes={(mes) => abrir(null, mes)} />
      </section>

      <div className={`${tarjeta} mt-4 overflow-x-auto`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-black/10">
              <th className={`${thBase} text-left`}>Concepto</th>
              {p.meses.map((m) => (
                <th key={m.mes} className={`${th} ${m.mes === mesActual ? 'bg-gris-claro text-azul' : ''}`}>
                  {m.nombre.slice(0, 3)}
                </th>
              ))}
              <th className={th}>Total {anio}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {p.conceptos.map((c) => {
              const nombre = etiquetaConcepto(c.concepto)
              return (
                <tr key={c.concepto}>
                  <td className="whitespace-nowrap px-2 py-2 font-medium">
                    <Cifra valor={1} onAbrir={() => abrir(c.concepto, null)} etiqueta={`${nombre} ${anio}`}>
                      {nombre}
                    </Cifra>
                  </td>
                  {p.meses.map((m) => (
                    <Celda
                      key={m.mes}
                      m={m.porConcepto[c.concepto]}
                      actual={m.mes === mesActual}
                      onAbrir={() => abrir(c.concepto, m.mes)}
                      etiqueta={`${nombre}, ${m.nombre} ${anio}`}
                    />
                  ))}
                  <td className={`${num} font-semibold`}>
                    <Cifra valor={c.total.total || c.total.simulado} onAbrir={() => abrir(c.concepto, null)} etiqueta={`${nombre}, total ${anio}`}>
                      {miles(c.total.total)}
                    </Cifra>
                  </td>
                </tr>
              )
            })}
            {!cargando && p.conceptos.length === 0 && (
              <tr>
                <td colSpan={14} className="px-3 py-8 text-center text-gris">
                  Sin ingresos registrados ni proyectados en {anio}.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="bg-rosado font-semibold text-azul-oscuro">
              <td className="px-2 py-2">
                <Cifra valor={p.total.total} onAbrir={() => abrir(null, null)} etiqueta={`todos los ingresos ${anio}`}>
                  Total del mes
                </Cifra>
              </td>
              {p.meses.map((m) => (
                <td key={m.mes} className={num}>
                  <Cifra valor={m.total.total || m.total.simulado} onAbrir={() => abrir(null, m.mes)} etiqueta={`total de ${m.nombre} ${anio}`}>
                    {miles(m.total.total)}
                  </Cifra>
                </td>
              ))}
              <td className={num}>
                <Cifra valor={p.total.total || p.total.simulado} onAbrir={() => abrir(null, null)} etiqueta={`total ${anio}`}>
                  {miles(p.total.total)}
                </Cifra>
              </td>
            </tr>
            <tr className="text-xs">
              <td className="px-2 py-1.5">
                <span className="flex items-center gap-1.5">
                  <Muestra tipo="recibido" /> Recibido
                </span>
              </td>
              {p.meses.map((m) => (
                <td key={m.mes} className={`${num} py-1.5`}>
                  <Cifra valor={m.total.recibido} onAbrir={() => abrir(null, m.mes, 'recibido')} etiqueta={`recibido en ${m.nombre} ${anio}`}>
                    {miles(m.total.recibido)}
                  </Cifra>
                </td>
              ))}
              <td className={`${num} py-1.5`}>
                <Cifra valor={p.total.recibido} onAbrir={() => abrir(null, null, 'recibido')} etiqueta={`recibido ${anio}`}>
                  {miles(p.total.recibido)}
                </Cifra>
              </td>
            </tr>
            <tr className="text-xs">
              <td className="px-2 py-1.5">
                <span className="flex items-center gap-1.5">
                  <Muestra tipo="pendiente" /> Por recibir
                </span>
              </td>
              {p.meses.map((m) => (
                <td key={m.mes} className={`${num} py-1.5`}>
                  <Cifra valor={porRecibir(m.total)} onAbrir={() => abrir(null, m.mes, 'porRecibir')} etiqueta={`por recibir en ${m.nombre} ${anio}`}>
                    {miles(porRecibir(m.total))}
                  </Cifra>
                </td>
              ))}
              <td className={`${num} py-1.5`}>
                <Cifra valor={porRecibir(p.total)} onAbrir={() => abrir(null, null, 'porRecibir')} etiqueta={`por recibir ${anio}`}>
                  {miles(porRecibir(p.total))}
                </Cifra>
              </td>
            </tr>
            {simulando && (
              <tr className="text-xs font-medium" style={{ color: COLOR_SIMULADO }}>
                <td className="px-2 py-1.5">
                  <span className="flex items-center gap-1.5">
                    <Muestra tipo="simulado" /> Simulado
                  </span>
                </td>
                {p.meses.map((m) => (
                  <td key={m.mes} className={`${num} py-1.5`}>
                    {m.total.simulado > 0 ? '+' : ''}
                    {miles(m.total.simulado)}
                  </td>
                ))}
                <td className={`${num} py-1.5`}>
                  {p.total.simulado > 0 ? '+' : ''}
                  {miles(p.total.simulado)}
                </td>
              </tr>
            )}
          </tfoot>
        </table>
      </div>
      <p className="mt-2 text-xs text-gris">
        Considera honorarios, cuotas de formalización, modificación, término de giro, regularización y declaración de
        renta, y cobranza. Las cuotas de servicios cuentan en su mes. <span className="text-[#C9744F]">*</span> Incluye
        honorarios proyectados con la tarifa de la empresa, para meses que aún no tienen honorarios registrados.
        {simulando && (
          <>
            {' '}
            <span style={{ color: COLOR_SIMULADO }}>+</span> Incluye montos simulados (en verde); la fila «Total del mes» los suma.
          </>
        )}{' '}
        Haz clic en un concepto o monto para ver qué clientes lo componen.
      </p>

      {seleccion && <Desglose meses={p.meses} anio={anio} seleccion={seleccion} onCerrar={() => setSeleccion(null)} />}
    </div>
  )
}
````
