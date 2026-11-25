# Conectar TribuApp con Supabase

Pasos para que la aplicación guarde los datos en la nube, se sincronice entre
dispositivos y pida inicio de sesión. **Todo lo que implique contraseñas lo haces
tú**; yo no creo cuentas ni manejo claves.

Mientras no completes estos pasos, la aplicación sigue funcionando en modo local
con datos ficticios guardados solo en tu navegador.

---

## 1. Crear el proyecto

1. Entra a <https://supabase.com> y crea una cuenta con el correo de la oficina.
2. **New project**. Anota la contraseña de la base de datos que te pida y guárdala
   en tu gestor de contraseñas: no se puede recuperar.
3. Región: elige **South America (São Paulo)**, la más cercana a Chile.

## 2. Crear las tablas

1. En el panel, abre **SQL Editor** → **New query**.
2. Copia **todo** el contenido de [`migrations/0001_inicial.sql`](migrations/0001_inicial.sql)
   y pégalo.
3. Pulsa **Run**. Debe decir «Success».

Esto crea las tablas, los permisos y la lista de usuarios autorizados.

Después, en una consulta nueva, ejecuta igual [`migrations/0002_servicios_f29.sql`](migrations/0002_servicios_f29.sql)
(servicios con cuotas, detalle de Cobranza y F29 independiente). Cada migración se
ejecuta **una sola vez** y en orden; nunca vuelvas a ejecutar una que ya corriste.

## 3. Cerrar el registro público

Esto impide que cualquier persona cree una cuenta.

1. **Authentication** → **Sign In / Providers** → **Email**.
2. Desactiva **Allow new users to sign up**. Guarda.

## 4. Crear la cuenta de la oficina

1. **Authentication** → **Users** → **Add user** → **Create new user**.
2. Escribe el correo de la oficina y una contraseña. Marca **Auto Confirm User**.
3. Copia el **User UID** que aparece en la lista (es un código largo con guiones).

## 5. Autorizar esa cuenta

En **SQL Editor**, ejecuta esto reemplazando el código por el User UID del paso anterior:

```sql
insert into public.usuarios_autorizados (user_id)
values ('pega-aqui-el-user-uid');
```

Sin esta fila, la cuenta inicia sesión pero no ve ningún dato. Para sumar a otra
persona más adelante: repite los pasos 4 y 5.

## 6. Copiar las claves

1. **Project Settings** → **API Keys**.
2. Copia la **Project URL** y la clave **anon public**.

> ⚠️ La clave **service_role** no se usa nunca en la aplicación. Si la copias por
> error, cualquiera que la obtenga puede leer y borrar todo.

## 7. Configurar la aplicación

En la carpeta del proyecto, copia `.env.example` como `.env.local` y complétalo:

```
VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
VITE_CORREOS_AUTORIZADOS=correo@de-la-oficina
```

`.env.local` no se sube a ningún repositorio.

Después reinicia el servidor: detén `npm run dev` con `Ctrl+C` y vuelve a ejecutarlo.
La aplicación pedirá correo y contraseña, y la franja rosada de «modo local»
desaparecerá.

## 8. Comprobar

1. Inicia sesión con la cuenta de la oficina. Debe entrar.
2. Agrega una empresa de prueba en Obligaciones.
3. Abre la aplicación en otro navegador o dispositivo: la empresa debe aparecer.
4. Intenta entrar con otro correo: debe decir que la cuenta no tiene acceso.
5. Borra la empresa de prueba (archívala).

---

## Respaldos

El plan gratuito de Supabase **no incluye respaldos automáticos**. Opciones:

- **Manual:** en el panel, **Database** → **Backups** → **Download**.
- **Con el plan Pro:** respaldos diarios automáticos.

Conviene descargar un respaldo al menos una vez al mes, y siempre antes de un
cambio grande.

## Pausa por inactividad

El plan gratuito pausa el proyecto tras unos 7 días sin uso. Con uso diario de
oficina no debería ocurrir; si pasa, se reactiva desde el panel.
