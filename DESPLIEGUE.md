# Publicar TribuApp (GitHub + Vercel)

Con esto TribuApp queda en una dirección propia (`https://….vercel.app`), se abre
desde cualquier computador o celular y no depende de la ventana negra. Cada vez
que subas cambios a GitHub, Vercel la vuelve a publicar sola.

Antes: Supabase ya debe estar configurado (ver [supabase/INSTALACION.md](supabase/INSTALACION.md)).
La versión publicada **no arranca sin Supabase**: si faltan las claves, muestra
«TribuApp no está configurada» en vez de abrirse sin inicio de sesión.

## 1. Crear el repositorio en GitHub

1. Entra a <https://github.com/new>.
2. **Repository name:** `tribuapp`.
3. Marca **Private**.
4. **No** agregues README, .gitignore ni licencia (el proyecto ya los tiene).
5. **Create repository**.

## 2. Subir el código

En la carpeta del proyecto, abre una terminal (clic derecho → **Abrir en Terminal**):

```
git init -b main
git add .
git status
```

Revisa la lista de `git status`: **no** deben aparecer `.env.local`, `.env.pruebas`
ni las carpetas `TRIBUTEK_Gestion_Contable` o `TRIBUTEK_Web_Tools`. El `.gitignore`
ya las excluye. Si aparece alguna, detente.

Luego, reemplazando `TU-USUARIO` por tu usuario de GitHub:

```
git commit -m "TribuApp: versión inicial"
git remote add origin https://github.com/TU-USUARIO/tribuapp.git
git push -u origin main
```

La primera vez se abre una ventana para iniciar sesión en GitHub.

## 3. Importar en Vercel

1. Entra a <https://vercel.com> y crea una cuenta con **Continue with GitHub**
   (plan **Hobby**, gratis).
2. **Add New…** → **Project** → junto a `tribuapp`, **Import**. Si no aparece,
   pulsa **Adjust GitHub App Permissions** y dale acceso a ese repositorio.
3. Deja la configuración como viene (ya está en `vercel.json`).
4. Abre **Environment Variables** y agrega estas tres, con los mismos valores de
   tu `.env.local`:

   | Nombre | Valor |
   |---|---|
   | `VITE_SUPABASE_URL` | la Project URL de Supabase |
   | `VITE_SUPABASE_ANON_KEY` | la clave **anon public** (nunca la `service_role`) |
   | `VITE_CORREOS_AUTORIZADOS` | correos autorizados, separados por coma |

5. **Deploy**. Al terminar muestra la dirección (algo como `https://tribuapp.vercel.app`).

Si olvidaste las variables: agrégalas en **Settings → Environment Variables** y
luego **Deployments** → último despliegue → **⋯** → **Redeploy**. Las variables
solo se aplican al volver a publicar.

## 4. Avisarle a Supabase la nueva dirección

Supabase → **Authentication** → **URL Configuration**:

- **Site URL:** la dirección de Vercel.
- **Redirect URLs:** agrega la misma dirección seguida de `/**`.

## 5. Comprobar

1. Abre la dirección: debe pedir correo y contraseña.
2. Entra con la cuenta de la oficina y revisa que aparezcan los datos.
3. Recarga estando en una sección (por ejemplo `/f29`): debe seguir ahí, no dar error 404.
4. Instálala como aplicación (ícono de instalar en la barra de Chrome, o en el
   celular **Compartir → Agregar a inicio**).

## Publicar cambios después

```
npm test
git add .
git commit -m "Describe el cambio"
git push
```

Vercel publica sola en uno o dos minutos. La aplicación instalada se actualiza la
próxima vez que se abre.

Si algo sale mal: Vercel → **Deployments** → elige una versión anterior → **⋯** →
**Promote to Production**, y vuelve en segundos.
