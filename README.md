# TribuApp

Aplicación privada de gestión contable y administrativa de Somos Tributek.
React + TypeScript + Vite, Tailwind CSS, Supabase y PWA instalable.

## Uso local

```bash
npm install
npm run dev
```

Abre http://localhost:5173. Sin archivo `.env.local` la aplicación funciona en
**modo local**: no pide inicio de sesión y los datos ficticios quedan solo en ese
navegador.

- Abrirla e instalarla en Chrome: [USAR.md](USAR.md)
- Conectarla a Supabase y restringir el acceso: [supabase/INSTALACION.md](supabase/INSTALACION.md)

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Revisa tipos y compila a `dist/` |
| `npm run preview` | Sirve la versión compilada (para probar la PWA) |
| `npm test` | Pruebas de cálculos y utilidades |

## Estructura

```
src/app/         rutas, menú y sesión
src/components/  interfaz compartida
src/datos/       repositorio (local o Supabase) y datos de prueba
src/features/    un directorio por módulo
src/lib/         cliente Supabase y utilidades (RUT, CLP)
src/types/       tipos de datos compartidos
src/styles/      identidad visual
supabase/        esquema SQL versionado
pruebas/f29/     CSV ficticios y resultados esperados (ver su LEEME.md)
```

## Avance

| Módulo | Estado |
|---|---|
| Obligaciones | Listo |
| Facturación mensual | Listo |
| Balances | Listo (sin archivos adjuntos) |
| Proyección F29 | Listo |
| Proyecciones TRIBUTEK | Listo |
| Inicio | Listo |

Publicación en Vercel: [DESPLIEGUE.md](DESPLIEGUE.md).

## Reglas

- No incluir datos reales de clientes ni credenciales en el código.
- Las claves y los correos autorizados van solo en `.env.local` (ver `.env.example`).
- Acceso: la aplicación rechaza los correos fuera de `VITE_CORREOS_AUTORIZADOS`, y
  la base de datos solo responde a los usuarios de la tabla `usuarios_autorizados`.
- Los sistemas anteriores de Tributek son referencia de solo lectura, y sus carpetas
  (`TRIBUTEK_Gestion_Contable`, `TRIBUTEK_Web_Tools`) están excluidas de Git porque
  contienen datos reales de clientes.
