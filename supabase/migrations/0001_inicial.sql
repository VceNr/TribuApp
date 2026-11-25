-- TribuApp · Esquema inicial (Etapas 1 y 2)
-- Aún NO se ha aplicado a ninguna base: se ejecutará al conectar Supabase.
-- Las columnas coinciden una a una con src/types/datos.ts.

-- ---------------------------------------------------------------------------
-- Acceso privado
-- Solo las cuentas listadas aquí pueden leer o escribir datos.
-- La fila se agrega a mano desde el panel de Supabase (no hay registro público).
-- ---------------------------------------------------------------------------
create table public.usuarios_autorizados (
  user_id uuid primary key references auth.users (id) on delete cascade,
  creado_en timestamptz not null default now()
);

alter table public.usuarios_autorizados enable row level security;
-- Sin políticas: ningún usuario de la app puede leerla ni modificarla.

create function public.es_autorizado()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.usuarios_autorizados where user_id = (select auth.uid())
  );
$$;

-- ---------------------------------------------------------------------------
-- Empresas: registro único compartido por todos los módulos.
-- No se guardan claves del SII.
-- ---------------------------------------------------------------------------
create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  rut text not null default '',             -- sin puntos, con guion: 12345678-5
  razon_social text not null,
  regimen text not null default 'otro'
    check (regimen in ('14a', '14d3', '14d8', 'renta_presunta', 'otro')),
  iva text not null default 'afecta'
    check (iva in ('afecta', 'exenta', 'mixta')),
  honorario_mensual integer not null default 0 check (honorario_mensual >= 0),
  tasa_ppm numeric(6, 3) not null default 0.3 check (tasa_ppm >= 0),  -- porcentaje
  activa boolean not null default true,     -- las empresas se archivan, no se borran
  fecha_ingreso date,
  telefono text not null default '',
  contacto text not null default '',
  correo text not null default '',
  comuna text not null default '',
  maquina_pago text not null default '',
  notas text not null default '',
  creado_en timestamptz not null default now()
);
create unique index empresas_rut_unico on public.empresas (rut) where rut <> '';
create index empresas_filtros_idx on public.empresas (activa, regimen, iva);

-- ---------------------------------------------------------------------------
-- Obligaciones: un registro por empresa y mes, con sus cargos por concepto
-- ---------------------------------------------------------------------------
create table public.obligaciones (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  anio integer not null check (anio between 2000 and 2100),
  mes integer not null check (mes between 1 and 12),
  estado text not null default 'no_enviado'
    check (estado in ('no_enviado', 'enviado', 'f29_enviado', 'pagado')),
  unique (empresa_id, anio, mes)
);

create table public.cargos (
  id uuid primary key default gen_random_uuid(),
  obligacion_id uuid not null references public.obligaciones (id) on delete cascade,
  concepto text not null,
  monto integer not null default 0 check (monto >= 0),
  orden integer not null default 0,
  vencimiento date,
  nota text not null default '',
  unique (obligacion_id, concepto)
);

-- Pagos y abonos. El reparto sobre los cargos se calcula en la app (del más
-- antiguo al más nuevo), por eso no existe una tabla de asignaciones.
create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  anio integer not null,
  mes integer not null check (mes between 1 and 12),
  fecha date not null,
  monto integer not null check (monto > 0),
  glosa text not null default '',
  concepto_destino text not null default 'PAGO TODO',
  creado_en timestamptz not null default now()
);
create index pagos_empresa_idx on public.pagos (empresa_id, fecha);

create table public.convenios (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  descripcion text not null default 'Convenio',
  cuota integer not null check (cuota > 0),
  cuotas_total integer not null check (cuotas_total > 0),
  anio_inicio integer not null,
  mes_inicio integer not null check (mes_inicio between 1 and 12),
  finalizado boolean not null default false
);

-- Formalización, Modificación, Operación Renta.
create table public.servicios (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  tipo text not null,
  fecha date not null,
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'en_proceso', 'completado')),
  notas text not null default ''
);

-- Facturación mensual: una fila por documento. Nombre y RUT se copian para que
-- el histórico no cambie si después se edita la empresa.
create table public.facturacion_items (
  id uuid primary key default gen_random_uuid(),
  anio integer not null,
  mes integer not null check (mes between 1 and 12),
  tipo text not null check (tipo in ('mensual', 'otro')),
  empresa_id uuid references public.empresas (id) on delete restrict,
  nombre text not null default '',
  rut text not null default '',
  monto integer not null default 0 check (monto >= 0),
  monto_editado boolean not null default false,
  glosa text not null default '',
  numero_factura text not null default '',
  fecha_factura date,
  estado text not null default 'PENDIENTE'
    check (estado in ('PENDIENTE', 'EMITIDA', 'ANULADA / NC', 'REEMPLAZADA')),
  factura_anulada text not null default '',
  numero_nota_credito text not null default '',
  factura_reemplazo text not null default '',
  notas text not null default '',
  servicio_id uuid unique references public.servicios (id) on delete set null,  -- un pendiente por servicio
  creado_en timestamptz not null default now()
);
-- Una sola fila mensual por empresa y período.
create unique index facturacion_mensual_unica
  on public.facturacion_items (anio, mes, empresa_id) where tipo = 'mensual';

create table public.facturacion_periodos (
  id uuid primary key default gen_random_uuid(),
  anio integer not null,
  mes integer not null check (mes between 1 and 12),
  total_sii integer not null default 0 check (total_sii >= 0),
  unique (anio, mes)
);

-- ---------------------------------------------------------------------------
-- Balances: papel de trabajo por empresa y año tributario
-- ---------------------------------------------------------------------------
create table public.balances (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete restrict,
  anio_tributario integer not null check (anio_tributario between 2020 and 2100),
  checklist jsonb not null default '{}',
  estado text not null default 'SIN INICIAR'
    check (estado in ('SIN INICIAR', 'EN PROCESO', 'LISTO')),
  contenido jsonb not null default '{"secciones":{},"informacion":"","notas":"","partidas":[]}',
  utilidad_estimada bigint,
  actualizado_en timestamptz not null default now(),
  unique (empresa_id, anio_tributario)
);

-- ---------------------------------------------------------------------------
-- Recordatorios del panel de Inicio
-- ---------------------------------------------------------------------------
create table public.recordatorios (
  id uuid primary key default gen_random_uuid(),
  texto text not null,
  fecha date not null,
  empresa_id uuid references public.empresas (id) on delete cascade,
  hecho boolean not null default false,
  creado_en timestamptz not null default now()
);
create index recordatorios_fecha_idx on public.recordatorios (hecho, fecha);

-- ---------------------------------------------------------------------------
-- Permisos: todas las tablas, solo usuarios autorizados
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'empresas', 'obligaciones', 'cargos', 'pagos', 'convenios', 'servicios', 'facturacion_items',
    'facturacion_periodos', 'balances', 'recordatorios'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Solo usuarios autorizados" on public.%I for all to authenticated
         using (public.es_autorizado()) with check (public.es_autorizado())',
      t
    );
  end loop;
end $$;
