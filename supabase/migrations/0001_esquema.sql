-- Esquema v1 del sistema para agencias de viajes.
-- Multi-agencia: cada tabla lleva agencia_id y RLS filtra por la agencia del usuario.

create extension if not exists pgcrypto;

-- ===== Tipos =====
create type rol_usuario as enum ('duena', 'asesor');
create type tipo_servicio as enum ('vuelo', 'hotel', 'traslado', 'tour', 'seguro', 'otro');
create type tipo_proveedor as enum ('aerolinea', 'hotel', 'operador', 'transporte', 'seguro', 'otro');
create type estado_cotizacion as enum ('borrador', 'enviada', 'aceptada', 'rechazada');
create type estado_expediente as enum ('confirmado', 'en_viaje', 'terminado', 'cancelado');
create type estado_reserva as enum ('pendiente', 'confirmada', 'cancelada');
create type metodo_pago as enum ('efectivo', 'transferencia', 'tarjeta', 'otro');

-- ===== Utilidades =====
create or replace function public.tocar_actualizado_en()
returns trigger language plpgsql as $$
begin
  new.actualizado_en := now();
  return new;
end $$;

-- ===== Tablas =====
create table public.agencias (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  telefono text,
  correo text,
  logo_url text,
  moneda text not null default 'MXN',
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create table public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  agencia_id uuid not null references public.agencias(id) on delete cascade,
  nombre text not null default '',
  rol rol_usuario not null default 'asesor',
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index on public.perfiles(agencia_id);

-- Agencia y rol del usuario actual (security definer para evitar recursión en RLS)
create or replace function public.mi_agencia_id()
returns uuid language sql stable security definer set search_path = public as $$
  select agencia_id from public.perfiles where id = auth.uid() and activo
$$;

create or replace function public.soy_duena()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select rol = 'duena' from public.perfiles where id = auth.uid() and activo), false)
$$;

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  agencia_id uuid not null default public.mi_agencia_id() references public.agencias(id) on delete cascade,
  nombre text not null,
  telefono text,
  correo text,
  fecha_nacimiento date,
  canal_origen text,
  asesor_id uuid references public.perfiles(id) on delete set null default auth.uid(),
  notas text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index on public.clientes(agencia_id, nombre);

create table public.pasajeros (
  id uuid primary key default gen_random_uuid(),
  agencia_id uuid not null default public.mi_agencia_id() references public.agencias(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  nombre text not null,
  fecha_nacimiento date,
  pasaporte_numero text,
  pasaporte_vence date,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index on public.pasajeros(cliente_id);

create table public.proveedores (
  id uuid primary key default gen_random_uuid(),
  agencia_id uuid not null default public.mi_agencia_id() references public.agencias(id) on delete cascade,
  nombre text not null,
  tipo tipo_proveedor not null default 'otro',
  contacto text,
  telefono text,
  correo text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index on public.proveedores(agencia_id, nombre);

create table public.cotizaciones (
  id uuid primary key default gen_random_uuid(),
  agencia_id uuid not null default public.mi_agencia_id() references public.agencias(id) on delete cascade,
  folio text,
  cliente_id uuid not null references public.clientes(id) on delete restrict,
  asesor_id uuid references public.perfiles(id) on delete set null default auth.uid(),
  destino text not null,
  fecha_inicio date,
  fecha_fin date,
  adultos int not null default 1 check (adultos >= 0),
  menores int not null default 0 check (menores >= 0),
  estado estado_cotizacion not null default 'borrador',
  version int not null default 1,
  cotizacion_origen_id uuid references public.cotizaciones(id) on delete set null,
  vigencia date,
  notas text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (agencia_id, folio)
);
create index on public.cotizaciones(agencia_id, estado);
create index on public.cotizaciones(cliente_id);

create table public.cotizacion_servicios (
  id uuid primary key default gen_random_uuid(),
  agencia_id uuid not null default public.mi_agencia_id() references public.agencias(id) on delete cascade,
  cotizacion_id uuid not null references public.cotizaciones(id) on delete cascade,
  tipo tipo_servicio not null default 'otro',
  descripcion text not null,
  proveedor_id uuid references public.proveedores(id) on delete set null,
  fecha date,
  cantidad numeric(10,2) not null default 1 check (cantidad > 0),
  costo_unitario numeric(12,2) not null default 0 check (costo_unitario >= 0),
  precio_unitario numeric(12,2) not null default 0 check (precio_unitario >= 0),
  orden int not null default 0,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index on public.cotizacion_servicios(cotizacion_id);

create table public.expedientes (
  id uuid primary key default gen_random_uuid(),
  agencia_id uuid not null default public.mi_agencia_id() references public.agencias(id) on delete cascade,
  folio text,
  cotizacion_id uuid references public.cotizaciones(id) on delete set null,
  cliente_id uuid not null references public.clientes(id) on delete restrict,
  asesor_id uuid references public.perfiles(id) on delete set null default auth.uid(),
  destino text not null,
  fecha_inicio date,
  fecha_fin date,
  estado estado_expediente not null default 'confirmado',
  total numeric(12,2) not null default 0 check (total >= 0),
  notas text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (agencia_id, folio)
);
create index on public.expedientes(agencia_id, fecha_inicio);
create index on public.expedientes(cliente_id);

create table public.expediente_pasajeros (
  id uuid primary key default gen_random_uuid(),
  agencia_id uuid not null default public.mi_agencia_id() references public.agencias(id) on delete cascade,
  expediente_id uuid not null references public.expedientes(id) on delete cascade,
  pasajero_id uuid not null references public.pasajeros(id) on delete cascade,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (expediente_id, pasajero_id)
);

create table public.reservas (
  id uuid primary key default gen_random_uuid(),
  agencia_id uuid not null default public.mi_agencia_id() references public.agencias(id) on delete cascade,
  expediente_id uuid not null references public.expedientes(id) on delete cascade,
  tipo tipo_servicio not null default 'otro',
  descripcion text not null,
  proveedor_id uuid references public.proveedores(id) on delete set null,
  localizador text,
  estado estado_reserva not null default 'pendiente',
  costo numeric(12,2) not null default 0 check (costo >= 0),
  fecha_servicio date,
  fecha_limite_pago date,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index on public.reservas(expediente_id);
create index on public.reservas(agencia_id, fecha_limite_pago);

create table public.pagos_cliente (
  id uuid primary key default gen_random_uuid(),
  agencia_id uuid not null default public.mi_agencia_id() references public.agencias(id) on delete cascade,
  expediente_id uuid not null references public.expedientes(id) on delete cascade,
  monto numeric(12,2) not null check (monto > 0),
  fecha date not null default current_date,
  metodo metodo_pago not null default 'transferencia',
  referencia text,
  registrado_por uuid references public.perfiles(id) on delete set null default auth.uid(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index on public.pagos_cliente(expediente_id);
create index on public.pagos_cliente(agencia_id, fecha);

create table public.pagos_proveedor (
  id uuid primary key default gen_random_uuid(),
  agencia_id uuid not null default public.mi_agencia_id() references public.agencias(id) on delete cascade,
  reserva_id uuid not null references public.reservas(id) on delete cascade,
  monto numeric(12,2) not null check (monto > 0),
  fecha date not null default current_date,
  metodo metodo_pago not null default 'transferencia',
  referencia text,
  registrado_por uuid references public.perfiles(id) on delete set null default auth.uid(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index on public.pagos_proveedor(reserva_id);

-- ===== actualizado_en automático =====
do $$
declare t text;
begin
  foreach t in array array['agencias','perfiles','clientes','pasajeros','proveedores','cotizaciones',
    'cotizacion_servicios','expedientes','expediente_pasajeros','reservas','pagos_cliente','pagos_proveedor']
  loop
    execute format('create trigger %I before update on public.%I for each row execute function public.tocar_actualizado_en()', 'tg_'||t||'_actualizado', t);
  end loop;
end $$;

-- ===== Folios por agencia (COT-0001, EXP-0001) =====
create table public.folios (
  agencia_id uuid not null references public.agencias(id) on delete cascade,
  prefijo text not null,
  ultimo int not null default 0,
  primary key (agencia_id, prefijo)
);

create or replace function public.siguiente_folio(p_agencia uuid, p_prefijo text)
returns text language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into public.folios(agencia_id, prefijo, ultimo) values (p_agencia, p_prefijo, 1)
  on conflict (agencia_id, prefijo) do update set ultimo = folios.ultimo + 1
  returning ultimo into n;
  return p_prefijo || '-' || lpad(n::text, 4, '0');
end $$;
revoke execute on function public.siguiente_folio(uuid, text) from public, anon, authenticated;

create or replace function public.asignar_folio()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.folio is null then
    new.folio := public.siguiente_folio(new.agencia_id, tg_argv[0]);
  end if;
  return new;
end $$;

create trigger tg_cotizaciones_folio before insert on public.cotizaciones
  for each row execute function public.asignar_folio('COT');
create trigger tg_expedientes_folio before insert on public.expedientes
  for each row execute function public.asignar_folio('EXP');

-- ===== Alta de usuario: crea perfil (y agencia si es la primera cuenta) =====
create or replace function public.alta_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_agencia uuid := nullif(new.raw_user_meta_data->>'agencia_id', '')::uuid;
  v_rol rol_usuario := 'asesor';
begin
  if v_agencia is null then
    insert into public.agencias(nombre)
    values (coalesce(nullif(new.raw_user_meta_data->>'agencia_nombre', ''), 'Mi agencia'))
    returning id into v_agencia;
    v_rol := 'duena';
  end if;
  insert into public.perfiles(id, agencia_id, nombre, rol)
  values (new.id, v_agencia, coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email, '@', 1)), v_rol);
  return new;
end $$;

create trigger tg_alta_usuario after insert on auth.users
  for each row execute function public.alta_usuario();

-- ===== Aceptar cotización -> expediente con reservas =====
create or replace function public.aceptar_cotizacion(p_cotizacion uuid)
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  c public.cotizaciones;
  v_exp uuid;
  v_total numeric(12,2);
begin
  select * into c from public.cotizaciones where id = p_cotizacion for update;
  if not found then raise exception 'Cotización no encontrada'; end if;

  select id into v_exp from public.expedientes where cotizacion_id = c.id;
  if v_exp is not null then return v_exp; end if;

  select coalesce(sum(cantidad * precio_unitario), 0) into v_total
  from public.cotizacion_servicios where cotizacion_id = c.id;

  insert into public.expedientes(agencia_id, cotizacion_id, cliente_id, asesor_id, destino, fecha_inicio, fecha_fin, total, notas)
  values (c.agencia_id, c.id, c.cliente_id, c.asesor_id, c.destino, c.fecha_inicio, c.fecha_fin, v_total, c.notas)
  returning id into v_exp;

  insert into public.reservas(agencia_id, expediente_id, tipo, descripcion, proveedor_id, costo, fecha_servicio)
  select c.agencia_id, v_exp, s.tipo, s.descripcion, s.proveedor_id, s.cantidad * s.costo_unitario, s.fecha
  from public.cotizacion_servicios s where s.cotizacion_id = c.id order by s.orden, s.creado_en;

  insert into public.expediente_pasajeros(agencia_id, expediente_id, pasajero_id)
  select c.agencia_id, v_exp, p.id from public.pasajeros p where p.cliente_id = c.cliente_id;

  update public.cotizaciones set estado = 'aceptada' where id = c.id;
  return v_exp;
end $$;

-- ===== Duplicar cotización como nueva versión =====
create or replace function public.duplicar_cotizacion(p_cotizacion uuid)
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  c public.cotizaciones;
  v_nueva uuid;
  v_raiz uuid;
  v_version int;
begin
  select * into c from public.cotizaciones where id = p_cotizacion;
  if not found then raise exception 'Cotización no encontrada'; end if;
  v_raiz := coalesce(c.cotizacion_origen_id, c.id);
  select coalesce(max(version), 1) + 1 into v_version from public.cotizaciones
  where id = v_raiz or cotizacion_origen_id = v_raiz;

  insert into public.cotizaciones(agencia_id, cliente_id, asesor_id, destino, fecha_inicio, fecha_fin, adultos, menores,
    version, cotizacion_origen_id, vigencia, notas)
  values (c.agencia_id, c.cliente_id, auth.uid(), c.destino, c.fecha_inicio, c.fecha_fin, c.adultos, c.menores,
    v_version, v_raiz, c.vigencia, c.notas)
  returning id into v_nueva;

  insert into public.cotizacion_servicios(agencia_id, cotizacion_id, tipo, descripcion, proveedor_id, fecha, cantidad, costo_unitario, precio_unitario, orden)
  select agencia_id, v_nueva, tipo, descripcion, proveedor_id, fecha, cantidad, costo_unitario, precio_unitario, orden
  from public.cotizacion_servicios where cotizacion_id = c.id;
  return v_nueva;
end $$;

-- ===== Vistas calculadas (respetan RLS del usuario) =====
create view public.v_cotizaciones with (security_invoker = true) as
select c.*,
  cl.nombre as cliente_nombre,
  coalesce(s.costo, 0)::numeric(12,2) as costo_total,
  coalesce(s.precio, 0)::numeric(12,2) as precio_total,
  (coalesce(s.precio, 0) - coalesce(s.costo, 0))::numeric(12,2) as margen,
  case when coalesce(s.precio, 0) > 0
    then round((coalesce(s.precio, 0) - coalesce(s.costo, 0)) / s.precio * 100, 1) end as margen_pct
from public.cotizaciones c
join public.clientes cl on cl.id = c.cliente_id
left join lateral (
  select sum(cantidad * costo_unitario) as costo, sum(cantidad * precio_unitario) as precio
  from public.cotizacion_servicios where cotizacion_id = c.id
) s on true;

create view public.v_expedientes with (security_invoker = true) as
select e.*,
  cl.nombre as cliente_nombre,
  coalesce(pc.pagado, 0)::numeric(12,2) as pagado,
  (e.total - coalesce(pc.pagado, 0))::numeric(12,2) as saldo,
  coalesce(r.costo, 0)::numeric(12,2) as costo_proveedores,
  coalesce(pp.pagado_prov, 0)::numeric(12,2) as pagado_proveedores,
  (e.total - coalesce(r.costo, 0))::numeric(12,2) as utilidad
from public.expedientes e
join public.clientes cl on cl.id = e.cliente_id
left join lateral (select sum(monto) as pagado from public.pagos_cliente where expediente_id = e.id) pc on true
left join lateral (select sum(costo) as costo from public.reservas where expediente_id = e.id and estado <> 'cancelada') r on true
left join lateral (
  select sum(p.monto) as pagado_prov from public.pagos_proveedor p
  join public.reservas rr on rr.id = p.reserva_id where rr.expediente_id = e.id
) pp on true;

create view public.v_reservas with (security_invoker = true) as
select r.*,
  e.folio as expediente_folio,
  e.destino,
  pr.nombre as proveedor_nombre,
  coalesce(p.pagado, 0)::numeric(12,2) as pagado,
  (r.costo - coalesce(p.pagado, 0))::numeric(12,2) as saldo
from public.reservas r
join public.expedientes e on e.id = r.expediente_id
left join public.proveedores pr on pr.id = r.proveedor_id
left join lateral (select sum(monto) as pagado from public.pagos_proveedor where reserva_id = r.id) p on true;

-- ===== RLS =====
alter table public.agencias enable row level security;
alter table public.perfiles enable row level security;
alter table public.folios enable row level security;

create policy agencias_ver on public.agencias for select to authenticated using (id = public.mi_agencia_id());
create policy agencias_editar on public.agencias for update to authenticated
  using (id = public.mi_agencia_id() and public.soy_duena()) with check (id = public.mi_agencia_id());

create policy perfiles_ver on public.perfiles for select to authenticated using (agencia_id = public.mi_agencia_id());
create policy perfiles_editar_propio on public.perfiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and agencia_id = public.mi_agencia_id());
create policy perfiles_duena on public.perfiles for update to authenticated
  using (agencia_id = public.mi_agencia_id() and public.soy_duena()) with check (agencia_id = public.mi_agencia_id());

-- Evita que un usuario se cambie de rol o de agencia a sí mismo
create or replace function public.proteger_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.soy_duena()
     and (new.rol is distinct from old.rol or new.activo is distinct from old.activo) then
    raise exception 'Solo la dueña puede cambiar roles';
  end if;
  if new.agencia_id is distinct from old.agencia_id and auth.uid() is not null then
    raise exception 'No se puede cambiar de agencia';
  end if;
  return new;
end $$;
create trigger tg_proteger_perfil before update on public.perfiles for each row execute function public.proteger_perfil();

do $$
declare t text;
begin
  foreach t in array array['clientes','pasajeros','proveedores','cotizaciones','cotizacion_servicios',
    'expedientes','expediente_pasajeros','reservas','pagos_cliente']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all to authenticated using (agencia_id = public.mi_agencia_id()) with check (agencia_id = public.mi_agencia_id())', t||'_agencia', t);
  end loop;
end $$;

-- Pagos a proveedores: los ve toda la agencia; solo la dueña los registra o modifica.
alter table public.pagos_proveedor enable row level security;
create policy pagos_proveedor_ver on public.pagos_proveedor for select to authenticated
  using (agencia_id = public.mi_agencia_id());
create policy pagos_proveedor_duena on public.pagos_proveedor for all to authenticated
  using (agencia_id = public.mi_agencia_id() and public.soy_duena())
  with check (agencia_id = public.mi_agencia_id() and public.soy_duena());

revoke all on public.folios from anon, authenticated;
revoke execute on function public.alta_usuario() from public, anon, authenticated;
revoke execute on function public.asignar_folio() from public, anon, authenticated;
