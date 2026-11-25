-- TribuApp · Migración 0002
-- Servicios con checklist y cuotas, detalle de Cobranza y control de F29
-- independiente del cobro.
--
-- Solo AGREGA columnas y una tabla. No borra datos. La única modificación de
-- registros existentes: las obligaciones en estado "F29 enviado" pasan a
-- cobro "Enviado" + F29 "Enviado", que es lo que ese estado significaba.
--
-- Se puede ejecutar más de una vez sin problema: cada paso revisa si ya existe.

begin;

-- ---------------------------------------------------------------------------
-- Cargos: detalle de Cobranza y parte que viene de cuotas de servicios
-- ---------------------------------------------------------------------------
alter table public.cargos add column if not exists detalle text not null default '';
alter table public.cargos add column if not exists monto_servicios integer not null default 0;

-- ---------------------------------------------------------------------------
-- Obligaciones: F29 independiente del estado de cobro
-- ---------------------------------------------------------------------------
alter table public.obligaciones add column if not exists f29_estado text not null default 'pendiente';
alter table public.obligaciones add column if not exists f29_fecha date;
alter table public.obligaciones add column if not exists f29_notas text not null default '';

-- Quita las reglas antiguas sobre el estado de cobro y del F29, tengan el nombre que tengan.
do $$
declare
  r record;
begin
  for r in
    select c.conname
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
     where n.nspname = 'public'
       and t.relname = 'obligaciones'
       and c.contype = 'c'
       and (pg_get_constraintdef(c.oid) ilike '%estado%')
  loop
    execute format('alter table public.obligaciones drop constraint %I', r.conname);
  end loop;
end $$;

update public.obligaciones
   set f29_estado = 'enviado', estado = 'enviado'
 where estado = 'f29_enviado';

alter table public.obligaciones
  add constraint obligaciones_estado_check
  check (estado in ('no_enviado', 'enviado', 'pagado'));
alter table public.obligaciones
  add constraint obligaciones_f29_estado_check
  check (f29_estado in ('pendiente', 'enviado', 'no_corresponde'));

-- ---------------------------------------------------------------------------
-- Servicios: valor total, checklist y cuotas
-- ---------------------------------------------------------------------------
alter table public.servicios add column if not exists valor_total integer not null default 0;
alter table public.servicios add column if not exists checklist jsonb not null default '{}';
alter table public.servicios add column if not exists creado_en timestamptz not null default now();

create table if not exists public.servicio_cuotas (
  id uuid primary key default gen_random_uuid(),
  servicio_id uuid not null references public.servicios (id) on delete cascade,
  numero integer not null check (numero >= 1),
  anio integer not null check (anio between 2000 and 2100),
  mes integer not null check (mes between 1 and 12),
  monto integer not null check (monto >= 0),
  vencimiento date,
  unique (servicio_id, numero)
);
create index if not exists servicio_cuotas_periodo_idx on public.servicio_cuotas (anio, mes);

alter table public.servicio_cuotas enable row level security;
drop policy if exists "Solo usuarios autorizados" on public.servicio_cuotas;
create policy "Solo usuarios autorizados"
  on public.servicio_cuotas
  for all
  to authenticated
  using (public.es_autorizado())
  with check (public.es_autorizado());

grant select, insert, update, delete on public.servicio_cuotas to authenticated;

commit;

-- Que la API vea de inmediato las columnas y la tabla nuevas.
notify pgrst, 'reload schema';
