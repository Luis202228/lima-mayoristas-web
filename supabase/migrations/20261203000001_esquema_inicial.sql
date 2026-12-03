-- =====================================================================
-- LIMA MAYORISTAS · Esquema inicial del MVP
-- Catálogo con variantes y SKU, precios escalonados, clientes, pedidos,
-- inventario con trazabilidad, pagos, despachos, auditoría y
-- libro de reclamaciones.
--
-- Principios:
--  * Los permisos viven en la base de datos (RLS), no solo en la interfaz.
--  * Precios, reservas de stock y márgenes se calculan aquí, nunca en el
--    navegador.
--  * Pedidos, stock, pagos y despachos solo cambian mediante funciones
--    que validan reglas de negocio y dejan rastro.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.rol_usuario as enum (
  'cliente', 'distribuidor', 'vendedor', 'almacen', 'produccion', 'admin', 'gerente'
);
create type public.categoria_comercial as enum ('mayorista', 'distribuidor');
create type public.estado_producto as enum ('borrador', 'publicado', 'archivado');
create type public.estado_pedido as enum (
  'pendiente', 'confirmado', 'pagado', 'en_preparacion', 'despachado',
  'entregado', 'cancelado', 'vencido'
);
create type public.canal_venta as enum (
  'web', 'whatsapp', 'tiktok_live', 'redes', 'presencial', 'telefono'
);
create type public.metodo_pago as enum (
  'transferencia', 'yape', 'plin', 'efectivo', 'tarjeta', 'otro'
);
create type public.tipo_movimiento as enum (
  'entrada', 'salida', 'ajuste', 'reserva', 'liberacion', 'despacho', 'devolucion'
);

-- ---------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------
create or replace function public.tocar_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Configuración comercial (una sola fila)
-- ---------------------------------------------------------------------
create table public.configuracion (
  id smallint primary key default 1 check (id = 1),
  margen_minimo_pct numeric(5,2) not null default 15 check (margen_minimo_pct >= 0),
  horas_vencimiento_pedido int not null default 48 check (horas_vencimiento_pedido > 0),
  umbral_pocas_unidades int not null default 10 check (umbral_pocas_unidades >= 0),
  updated_at timestamptz not null default now()
);
insert into public.configuracion (id) values (1);

-- ---------------------------------------------------------------------
-- Clientes y usuarios
-- ---------------------------------------------------------------------
create table public.listas_precio (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  requiere_registro boolean not null default false,
  activa boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  tipo_documento text not null check (tipo_documento in ('RUC', 'DNI', 'CE')),
  numero_documento text not null,
  razon_social text not null,
  nombre_comercial text,
  telefono text,
  categoria_comercial public.categoria_comercial not null default 'mayorista',
  lista_precio_id uuid references public.listas_precio(id),
  vendedor_id uuid,
  es_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tipo_documento, numero_documento)
);
create trigger empresas_updated before update on public.empresas
  for each row execute function public.tocar_updated_at();

create table public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null default '',
  celular text,
  rol public.rol_usuario not null default 'cliente',
  empresa_id uuid references public.empresas(id) on delete set null,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger perfiles_updated before update on public.perfiles
  for each row execute function public.tocar_updated_at();
create index on public.perfiles (empresa_id);

alter table public.empresas
  add constraint empresas_vendedor_fk foreign key (vendedor_id) references public.perfiles(id) on delete set null;

create table public.direcciones (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  etiqueta text not null default 'Principal',
  direccion text not null,
  distrito text,
  provincia text,
  departamento text not null default 'Lima',
  referencia text,
  agencia_preferida text,
  predeterminada boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.direcciones (empresa_id);

-- Rol del usuario actual (null si es visitante o está inactivo)
create or replace function public.rol_actual() returns public.rol_usuario
language sql stable security definer set search_path = public, pg_temp as $$
  select rol from public.perfiles where id = auth.uid() and activo
$$;

create or replace function public.tiene_rol(variadic roles public.rol_usuario[]) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(public.rol_actual() = any(roles), false)
$$;

create or replace function public.es_personal() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.tiene_rol('vendedor', 'almacen', 'produccion', 'admin', 'gerente')
$$;

create or replace function public.ve_finanzas() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.tiene_rol('admin', 'gerente')
$$;

create or replace function public.empresa_actual() returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select empresa_id from public.perfiles where id = auth.uid() and activo
$$;

-- Al registrarse en Supabase Auth se crea el perfil automáticamente
create or replace function public.crear_perfil_nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.perfiles (id, nombre, celular)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nombre', ''),
    new.raw_user_meta_data->>'celular'
  )
  on conflict (id) do nothing;
  return new;
end $$;
create trigger al_crear_usuario after insert on auth.users
  for each row execute function public.crear_perfil_nuevo_usuario();

-- Un cliente no puede cambiarse el rol, la empresa ni la categoría comercial
-- SECURITY INVOKER a propósito: current_user debe reflejar a quien hace el cambio
create or replace function public.proteger_campos_perfil() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if current_user in ('authenticated', 'anon') and not public.tiene_rol('admin', 'gerente') then
    if new.rol is distinct from old.rol or new.activo is distinct from old.activo
       or new.empresa_id is distinct from old.empresa_id then
      raise exception 'No autorizado para cambiar rol, estado o empresa' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger perfiles_proteger before update on public.perfiles
  for each row execute function public.proteger_campos_perfil();

-- SECURITY INVOKER a propósito: current_user debe reflejar a quien hace el cambio
create or replace function public.proteger_campos_empresa() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if current_user in ('authenticated', 'anon') and not public.tiene_rol('vendedor', 'admin', 'gerente') then
    if new.categoria_comercial is distinct from old.categoria_comercial
       or new.lista_precio_id is distinct from old.lista_precio_id
       or new.vendedor_id is distinct from old.vendedor_id
       or new.tipo_documento is distinct from old.tipo_documento
       or new.numero_documento is distinct from old.numero_documento then
      raise exception 'No autorizado para cambiar estos datos de la empresa' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger empresas_proteger before update on public.empresas
  for each row execute function public.proteger_campos_empresa();

-- Completar el registro de cliente: crea (o vincula) su empresa
create or replace function public.completar_registro(
  p_nombre text,
  p_celular text,
  p_tipo_documento text,
  p_numero_documento text,
  p_razon_social text,
  p_nombre_comercial text default null,
  p_direccion text default null,
  p_distrito text default null,
  p_provincia text default null,
  p_departamento text default 'Lima'
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_empresa uuid;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión' using errcode = '42501';
  end if;
  if coalesce(trim(p_razon_social), '') = '' or coalesce(trim(p_numero_documento), '') = '' then
    raise exception 'Faltan datos de la empresa' using errcode = '22023';
  end if;
  if p_tipo_documento = 'RUC' and p_numero_documento !~ '^(10|15|17|20)[0-9]{9}$' then
    raise exception 'El RUC debe tener 11 dígitos' using errcode = '22023';
  end if;
  if p_tipo_documento = 'DNI' and p_numero_documento !~ '^[0-9]{8}$' then
    raise exception 'El DNI debe tener 8 dígitos' using errcode = '22023';
  end if;
  if (select empresa_id from public.perfiles where id = v_uid) is not null then
    raise exception 'Tu cuenta ya tiene una empresa registrada' using errcode = '22023';
  end if;

  select id into v_empresa from public.empresas
   where tipo_documento = p_tipo_documento and numero_documento = p_numero_documento;

  if v_empresa is not null then
    -- La empresa ya existe: no se vincula automáticamente para evitar que
    -- alguien vea pedidos ajenos. El personal la vincula manualmente.
    raise exception 'Ese documento ya está registrado. Escríbenos por WhatsApp para vincular tu cuenta.'
      using errcode = '23505';
  end if;

  insert into public.empresas (tipo_documento, numero_documento, razon_social, nombre_comercial, telefono)
  values (p_tipo_documento, trim(p_numero_documento), trim(p_razon_social), nullif(trim(p_nombre_comercial), ''), p_celular)
  returning id into v_empresa;

  if coalesce(trim(p_direccion), '') <> '' then
    insert into public.direcciones (empresa_id, direccion, distrito, provincia, departamento, predeterminada)
    values (v_empresa, trim(p_direccion), p_distrito, p_provincia, coalesce(p_departamento, 'Lima'), true);
  end if;

  -- Cambio interno de empresa: se hace como dueño de la función
  update public.perfiles
     set nombre = trim(p_nombre), celular = p_celular, empresa_id = v_empresa
   where id = v_uid;

  return v_empresa;
end $$;

-- ---------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------
create table public.marcas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  slug text not null unique,
  descripcion text,
  logo_url text,
  orden int not null default 0,
  activa boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  padre_id uuid references public.categorias(id) on delete set null,
  nombre text not null,
  slug text not null unique,
  descripcion text,
  imagen_url text,
  orden int not null default 0,
  activa boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.colecciones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  slug text not null unique,
  descripcion text,
  activa boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.atributos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,          -- medida, color, diseno, material, gramaje
  nombre text not null,
  orden int not null default 0
);

create table public.unidades_venta (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,          -- UND, PAQ, DOC, CAJA
  nombre text not null,
  unidades int not null default 1 check (unidades > 0)
);

create table public.productos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  slug text not null unique,
  marca_id uuid references public.marcas(id),
  categoria_id uuid references public.categorias(id),
  descripcion text,
  beneficios text[] not null default '{}',
  composicion text,
  cuidados text,
  contenido_paquete text,
  tiempo_despacho text default '24 a 48 horas',
  video_url text,
  es_nuevo boolean not null default false,
  destacado boolean not null default false,
  estado public.estado_producto not null default 'borrador',
  es_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger productos_updated before update on public.productos
  for each row execute function public.tocar_updated_at();
create index on public.productos (categoria_id);
create index on public.productos (marca_id);
create index on public.productos (estado);

create table public.producto_colecciones (
  producto_id uuid references public.productos(id) on delete cascade,
  coleccion_id uuid references public.colecciones(id) on delete cascade,
  primary key (producto_id, coleccion_id)
);

create table public.variantes (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos(id) on delete cascade,
  sku text not null unique,
  nombre text not null,                 -- ej. "2 plazas · Gris"
  atributos jsonb not null default '{}'::jsonb,  -- {"medida":"2 plazas","color":"Gris"}
  unidad_venta_id uuid references public.unidades_venta(id),
  minimo_compra int not null default 1 check (minimo_compra >= 1),
  multiplo int not null default 1 check (multiplo >= 1),
  peso_kg numeric(8,3),
  preventa boolean not null default false,
  activa boolean not null default true,
  orden int not null default 0,
  es_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger variantes_updated before update on public.variantes
  for each row execute function public.tocar_updated_at();
create index on public.variantes (producto_id);

-- Costos: tabla aparte, solo administración y gerencia
create table public.variante_costos (
  variante_id uuid primary key references public.variantes(id) on delete cascade,
  costo_unitario numeric(12,2) not null check (costo_unitario >= 0),
  updated_at timestamptz not null default now()
);

create table public.imagenes (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos(id) on delete cascade,
  variante_id uuid references public.variantes(id) on delete cascade,
  url text not null,
  alt text,
  orden int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.imagenes (producto_id);

-- Precios escalonados: precio unitario desde cierta cantidad
create table public.escalas_precio (
  id uuid primary key default gen_random_uuid(),
  lista_id uuid not null references public.listas_precio(id) on delete cascade,
  variante_id uuid not null references public.variantes(id) on delete cascade,
  cantidad_min int not null check (cantidad_min >= 1),
  precio numeric(12,2) not null check (precio > 0),
  created_at timestamptz not null default now(),
  unique (lista_id, variante_id, cantidad_min)
);
create index on public.escalas_precio (variante_id);

-- Margen mínimo: nadie salvo gerencia puede poner un precio por debajo
-- SECURITY INVOKER a propósito: current_user debe reflejar a quien hace el cambio
create or replace function public.validar_margen_escala() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  v_costo numeric;
  v_margen numeric;
begin
  select costo_unitario into v_costo from public.variante_costos where variante_id = new.variante_id;
  if v_costo is null or v_costo = 0 then
    return new;
  end if;
  select margen_minimo_pct into v_margen from public.configuracion where id = 1;
  if new.precio < round(v_costo * (1 + v_margen / 100), 2) and not public.tiene_rol('gerente')
     and current_user in ('authenticated', 'anon') then
    raise exception 'El precio % está por debajo del margen mínimo (%%%). Solo gerencia puede aprobarlo.',
      new.precio, v_margen using errcode = '42501';
  end if;
  return new;
end $$;
create trigger escalas_validar_margen before insert or update on public.escalas_precio
  for each row execute function public.validar_margen_escala();

-- Lista de precios que corresponde al usuario actual
create or replace function public.lista_precio_actual() returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(
    (select e.lista_precio_id from public.empresas e where e.id = public.empresa_actual()),
    (select l.id from public.listas_precio l
       join public.empresas e on e.id = public.empresa_actual()
      where e.categoria_comercial = 'distribuidor' and l.codigo = 'distribuidor' and l.activa),
    (select id from public.listas_precio where codigo = 'general')
  )
$$;

-- Precio unitario para una cantidad (busca la escala aplicable).
-- Si la lista del cliente no tiene precio para esa variante, usa la general.
create or replace function public.precio_unitario(p_variante uuid, p_cantidad int, p_lista uuid default null)
returns table (precio numeric, cantidad_min int, lista_id uuid)
language sql stable security definer set search_path = public, pg_temp as $$
  with listas as (
    select coalesce(p_lista, public.lista_precio_actual()) as id, 1 as prioridad
    union all
    select id, 2 from public.listas_precio where codigo = 'general'
  )
  select e.precio, e.cantidad_min, e.lista_id
    from public.escalas_precio e
    join listas l on l.id = e.lista_id
   where e.variante_id = p_variante and e.cantidad_min <= greatest(p_cantidad, 1)
   order by l.prioridad, e.cantidad_min desc
   limit 1
$$;

-- ---------------------------------------------------------------------
-- Inventario
-- ---------------------------------------------------------------------
create table public.almacenes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  direccion text,
  principal boolean not null default false,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index almacenes_un_principal on public.almacenes (principal) where principal;

create table public.stock (
  variante_id uuid not null references public.variantes(id) on delete cascade,
  almacen_id uuid not null references public.almacenes(id),
  fisico int not null default 0,
  reservado int not null default 0 check (reservado >= 0),
  defectuoso int not null default 0 check (defectuoso >= 0),
  en_transito int not null default 0 check (en_transito >= 0),
  minimo_alerta int not null default 0 check (minimo_alerta >= 0),
  updated_at timestamptz not null default now(),
  primary key (variante_id, almacen_id)
);

create table public.movimientos_inventario (
  id bigint generated always as identity primary key,
  variante_id uuid not null references public.variantes(id),
  almacen_id uuid not null references public.almacenes(id),
  tipo public.tipo_movimiento not null,
  delta_fisico int not null default 0,
  delta_reservado int not null default 0,
  fisico_resultante int not null,
  reservado_resultante int not null,
  motivo text not null,
  pedido_id uuid,
  usuario_id uuid,
  autorizado_por uuid,
  created_at timestamptz not null default now()
);
create index on public.movimientos_inventario (variante_id, created_at desc);

create or replace function public.almacen_principal() returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select id from public.almacenes where principal and activo limit 1
$$;

-- Núcleo de inventario: TODO cambio de stock pasa por aquí y queda registrado.
-- Uso interno (lo llaman otras funciones); no se expone directamente.
create or replace function public._mover_stock(
  p_variante uuid, p_almacen uuid, p_tipo public.tipo_movimiento,
  p_delta_fisico int, p_delta_reservado int, p_motivo text,
  p_pedido uuid default null, p_autorizar_negativo boolean default false
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fisico int;
  v_reservado int;
begin
  insert into public.stock (variante_id, almacen_id) values (p_variante, p_almacen)
  on conflict do nothing;

  select fisico, reservado into v_fisico, v_reservado
    from public.stock where variante_id = p_variante and almacen_id = p_almacen
   for update;

  v_fisico := v_fisico + p_delta_fisico;
  v_reservado := v_reservado + p_delta_reservado;

  if v_reservado < 0 then
    raise exception 'La reserva no puede quedar negativa' using errcode = '23514';
  end if;
  if v_fisico < 0 and not p_autorizar_negativo then
    raise exception 'Stock insuficiente: quedaría en % unidades', v_fisico using errcode = '23514';
  end if;
  if v_reservado > greatest(v_fisico, 0) and p_delta_reservado > 0 then
    raise exception 'Stock disponible insuficiente para reservar' using errcode = '23514';
  end if;

  update public.stock
     set fisico = v_fisico, reservado = v_reservado, updated_at = now()
   where variante_id = p_variante and almacen_id = p_almacen;

  insert into public.movimientos_inventario
    (variante_id, almacen_id, tipo, delta_fisico, delta_reservado,
     fisico_resultante, reservado_resultante, motivo, pedido_id, usuario_id, autorizado_por)
  values
    (p_variante, p_almacen, p_tipo, p_delta_fisico, p_delta_reservado,
     v_fisico, v_reservado, p_motivo, p_pedido, auth.uid(),
     case when p_autorizar_negativo then auth.uid() end);
end $$;
revoke all on function public._mover_stock(uuid, uuid, public.tipo_movimiento, int, int, text, uuid, boolean) from public;

-- Entradas, salidas y ajustes manuales (almacén, administración, gerencia).
-- Dejar stock negativo exige gerencia y una justificación.
create or replace function public.registrar_movimiento(
  p_variante uuid, p_tipo public.tipo_movimiento, p_cantidad int, p_motivo text,
  p_almacen uuid default null, p_autorizar_negativo boolean default false
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_delta int;
begin
  if not public.tiene_rol('almacen', 'admin', 'gerente') then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Indica el motivo del movimiento' using errcode = '22023';
  end if;
  if p_tipo not in ('entrada', 'salida', 'ajuste', 'devolucion') then
    raise exception 'Tipo de movimiento no permitido manualmente' using errcode = '22023';
  end if;
  if p_tipo <> 'ajuste' and p_cantidad <= 0 then
    raise exception 'La cantidad debe ser mayor a cero' using errcode = '22023';
  end if;
  if p_autorizar_negativo and not public.tiene_rol('gerente') then
    raise exception 'Solo gerencia puede autorizar stock negativo' using errcode = '42501';
  end if;

  v_delta := case p_tipo
    when 'entrada' then p_cantidad
    when 'devolucion' then p_cantidad
    when 'salida' then -p_cantidad
    else p_cantidad            -- ajuste: con signo
  end;

  perform public._mover_stock(p_variante, coalesce(p_almacen, public.almacen_principal()),
    p_tipo, v_delta, 0, p_motivo, null, p_autorizar_negativo);
end $$;

-- Disponibilidad pública (sin revelar cantidades exactas a visitantes)
create or replace function public.disponibilidad(p_variantes uuid[])
returns table (variante_id uuid, estado text, disponible int)
language sql stable security definer set search_path = public, pg_temp as $$
  select v.id,
         case
           when v.preventa then 'preventa'
           when coalesce(sum(s.fisico - s.reservado), 0) <= 0 then 'agotado'
           when coalesce(sum(s.fisico - s.reservado), 0) <= (select umbral_pocas_unidades from public.configuracion where id = 1) then 'pocas'
           else 'en_stock'
         end,
         case when public.es_personal() or public.empresa_actual() is not null
              then greatest(coalesce(sum(s.fisico - s.reservado), 0), 0)::int end
    from public.variantes v
    left join public.stock s on s.variante_id = v.id
   where v.id = any(p_variantes)
   group by v.id, v.preventa
$$;

-- ---------------------------------------------------------------------
-- Pedidos
-- ---------------------------------------------------------------------
create sequence public.pedidos_numero_seq;

create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique default ('LM-' || lpad(nextval('public.pedidos_numero_seq')::text, 6, '0')),
  empresa_id uuid not null references public.empresas(id),
  cliente_id uuid references public.perfiles(id) on delete set null,
  creado_por uuid references public.perfiles(id) on delete set null,
  vendedor_id uuid references public.perfiles(id) on delete set null,
  canal public.canal_venta not null default 'web',
  estado public.estado_pedido not null default 'pendiente',
  lista_id uuid references public.listas_precio(id),
  subtotal numeric(12,2) not null default 0,
  descuento numeric(12,2) not null default 0 check (descuento >= 0),
  costo_envio numeric(12,2) not null default 0 check (costo_envio >= 0),
  total numeric(12,2) generated always as (subtotal - descuento + costo_envio) stored,
  direccion_entrega jsonb,
  notas text,
  motivo_cancelacion text,
  vence_en timestamptz,
  confirmado_en timestamptz,
  pagado_en timestamptz,
  despachado_en timestamptz,
  entregado_en timestamptz,
  es_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger pedidos_updated before update on public.pedidos
  for each row execute function public.tocar_updated_at();
create index on public.pedidos (empresa_id, created_at desc);
create index on public.pedidos (estado);

create table public.pedido_detalle (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos(id) on delete cascade,
  variante_id uuid not null references public.variantes(id),
  sku text not null,
  descripcion text not null,
  cantidad int not null check (cantidad > 0),
  precio_unitario numeric(12,2) not null check (precio_unitario >= 0),
  escala_desde int not null default 1,
  subtotal numeric(12,2) generated always as (round(cantidad * precio_unitario, 2)) stored
);
create index on public.pedido_detalle (pedido_id);

-- Costo congelado al confirmar (para margen real). Solo admin y gerencia.
create table public.pedido_costos (
  pedido_detalle_id uuid primary key references public.pedido_detalle(id) on delete cascade,
  costo_unitario numeric(12,2) not null
);

create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos(id) on delete cascade,
  monto numeric(12,2) not null check (monto > 0),
  metodo public.metodo_pago not null,
  referencia text,
  fecha date not null default current_date,
  registrado_por uuid references public.perfiles(id),
  created_at timestamptz not null default now()
);
create index on public.pagos (pedido_id);

create table public.despachos (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos(id) on delete cascade,
  agencia text not null,
  numero_guia text,
  costo numeric(12,2),
  fecha date not null default current_date,
  registrado_por uuid references public.perfiles(id),
  created_at timestamptz not null default now()
);
create index on public.despachos (pedido_id);

-- Cotiza un carrito: precios por escala y validaciones, calculados en servidor.
-- p_items: [{"variante_id": "...", "cantidad": 6}, ...]
create or replace function public.cotizar(p_items jsonb, p_lista uuid default null)
returns table (
  variante_id uuid, sku text, descripcion text, cantidad int,
  precio_unitario numeric, escala_desde int, subtotal numeric,
  minimo_compra int, multiplo int, disponible int, error text
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_lista uuid;
begin
  -- Solo el personal puede cotizar con una lista distinta a la propia
  v_lista := case when p_lista is not null and public.es_personal() then p_lista
                  else public.lista_precio_actual() end;

  return query
  with items as (
    select (i->>'variante_id')::uuid as vid, sum((i->>'cantidad')::int)::int as cant
      from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) i
     group by 1
  ),
  base as (
    select it.vid, it.cant, v.sku as v_sku, (p.nombre || ' · ' || v.nombre) as v_desc,
           v.minimo_compra as v_min, v.multiplo as v_mult, v.preventa, v.activa,
           p.estado,
           (select greatest(coalesce(sum(s.fisico - s.reservado), 0), 0)::int
              from public.stock s where s.variante_id = v.id) as v_disp,
           pu.precio as v_precio, pu.cantidad_min as v_desde
      from items it
      join public.variantes v on v.id = it.vid
      join public.productos p on p.id = v.producto_id
      left join lateral public.precio_unitario(v.id, it.cant, v_lista) pu on true
  )
  select b.vid, b.v_sku, b.v_desc, b.cant, b.v_precio, b.v_desde,
         round(b.cant * coalesce(b.v_precio, 0), 2), b.v_min, b.v_mult, b.v_disp,
         case
           when b.estado <> 'publicado' or not b.activa then 'Producto no disponible'
           when b.v_precio is null then 'Producto sin precio'
           when b.cant < b.v_min then 'Mínimo de compra: ' || b.v_min || ' unidades'
           when b.cant % b.v_mult <> 0 then 'Se vende en múltiplos de ' || b.v_mult
           when not b.preventa and b.cant > b.v_disp then 'Solo hay ' || b.v_disp || ' disponibles'
         end
    from base b;
end $$;

-- Crea un pedido. Cliente: para su propia empresa por la web.
-- Personal de ventas: para cualquier empresa y canal (WhatsApp, tienda, etc.).
create or replace function public.crear_pedido(
  p_items jsonb,
  p_direccion jsonb default null,
  p_notas text default null,
  p_canal public.canal_venta default 'web',
  p_empresa uuid default null
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_es_ventas boolean := public.tiene_rol('vendedor', 'admin', 'gerente');
  v_empresa uuid;
  v_lista uuid;
  v_pedido uuid;
  v_errores text;
  v_horas int;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión para enviar tu pedido' using errcode = '42501';
  end if;

  if v_es_ventas and p_empresa is not null then
    v_empresa := p_empresa;
  else
    v_empresa := public.empresa_actual();
    p_canal := 'web';
  end if;
  if v_empresa is null then
    raise exception 'Completa los datos de tu empresa antes de enviar el pedido' using errcode = '22023';
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido está vacío' using errcode = '22023';
  end if;

  select coalesce(e.lista_precio_id,
           case when e.categoria_comercial = 'distribuidor'
                then (select id from public.listas_precio where codigo = 'distribuidor' and activa) end,
           (select id from public.listas_precio where codigo = 'general'))
    into v_lista from public.empresas e where e.id = v_empresa;

  select string_agg(c.descripcion || ': ' || c.error, '; ') into v_errores
    from public.cotizar(p_items, v_lista) c where c.error is not null;
  if v_errores is not null then
    raise exception '%', v_errores using errcode = '22023';
  end if;

  select horas_vencimiento_pedido into v_horas from public.configuracion where id = 1;

  insert into public.pedidos (empresa_id, cliente_id, creado_por, vendedor_id, canal, lista_id,
                              direccion_entrega, notas, vence_en)
  values (v_empresa,
          case when v_es_ventas and p_empresa is not null then null else v_uid end,
          v_uid,
          case when v_es_ventas then v_uid else (select vendedor_id from public.empresas where id = v_empresa) end,
          p_canal, v_lista, p_direccion, nullif(trim(p_notas), ''),
          now() + make_interval(hours => v_horas))
  returning id into v_pedido;

  insert into public.pedido_detalle (pedido_id, variante_id, sku, descripcion, cantidad, precio_unitario, escala_desde)
  select v_pedido, c.variante_id, c.sku, c.descripcion, c.cantidad, c.precio_unitario, c.escala_desde
    from public.cotizar(p_items, v_lista) c;

  update public.pedidos
     set subtotal = (select coalesce(sum(subtotal), 0) from public.pedido_detalle where pedido_id = v_pedido)
   where id = v_pedido;

  return v_pedido;
end $$;

-- Margen bruto de un pedido (venta neta vs costo). Uso interno.
create or replace function public._margen_pedido_pct(p_pedido uuid, p_descuento numeric) returns numeric
language sql stable security definer set search_path = public, pg_temp as $$
  with t as (
    select sum(d.cantidad * d.precio_unitario) as venta,
           sum(d.cantidad * coalesce(pc.costo_unitario, vc.costo_unitario)) as costo,
           bool_and(coalesce(pc.costo_unitario, vc.costo_unitario) is not null) as completo
      from public.pedido_detalle d
      left join public.pedido_costos pc on pc.pedido_detalle_id = d.id
      left join public.variante_costos vc on vc.variante_id = d.variante_id
     where d.pedido_id = p_pedido
  )
  select case when completo and venta - p_descuento > 0
              then round((venta - p_descuento - costo) / (venta - p_descuento) * 100, 2) end
    from t
$$;

-- Descuento a un pedido: bloqueado si rompe el margen mínimo (salvo gerencia)
create or replace function public.aplicar_descuento(p_pedido uuid, p_monto numeric, p_costo_envio numeric default null)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_estado public.estado_pedido;
  v_subtotal numeric;
  v_margen numeric;
  v_minimo numeric;
begin
  if not public.tiene_rol('vendedor', 'admin', 'gerente') then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  select estado, subtotal into v_estado, v_subtotal from public.pedidos where id = p_pedido for update;
  if v_estado not in ('pendiente', 'confirmado') then
    raise exception 'Solo se puede modificar un pedido pendiente o confirmado' using errcode = '22023';
  end if;
  if p_monto < 0 or p_monto > v_subtotal then
    raise exception 'Descuento inválido' using errcode = '22023';
  end if;
  select margen_minimo_pct into v_minimo from public.configuracion where id = 1;
  v_margen := public._margen_pedido_pct(p_pedido, p_monto);
  if p_monto > 0 and (v_margen is null or v_margen < v_minimo) and not public.tiene_rol('gerente') then
    raise exception 'Este descuento deja el margen por debajo del mínimo (%%%). Requiere aprobación de gerencia.', v_minimo
      using errcode = '42501';
  end if;
  update public.pedidos
     set descuento = p_monto, costo_envio = coalesce(p_costo_envio, costo_envio)
   where id = p_pedido;
end $$;

-- Máquina de estados del pedido, con reservas y descuentos de stock
create or replace function public.cambiar_estado_pedido(
  p_pedido uuid, p_estado public.estado_pedido, p_motivo text default null
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_ped public.pedidos;
  v_almacen uuid := public.almacen_principal();
  v_rol public.rol_usuario := public.rol_actual();
  r record;
  v_permitido boolean;
begin
  select * into v_ped from public.pedidos where id = p_pedido for update;
  if not found then
    raise exception 'Pedido no encontrado' using errcode = 'P0002';
  end if;

  -- ¿Quién puede hacer qué transición?
  v_permitido := case
    when auth.uid() is null then true   -- tareas del sistema (service role / cron); anon no tiene permiso de ejecución
    when v_ped.estado = 'pendiente' and p_estado = 'cancelado'
         and (v_ped.empresa_id = public.empresa_actual() or v_rol in ('vendedor', 'admin', 'gerente')) then true
    when p_estado in ('confirmado', 'pagado', 'cancelado') and v_rol in ('vendedor', 'admin', 'gerente') then true
    when p_estado in ('en_preparacion', 'despachado', 'entregado') and v_rol in ('almacen', 'vendedor', 'admin', 'gerente') then true
    when p_estado = 'vencido' and v_rol in ('admin', 'gerente') then true
    else false
  end;
  if not v_permitido then
    raise exception 'No autorizado para este cambio' using errcode = '42501';
  end if;

  -- Transiciones válidas
  if not (
       (v_ped.estado = 'pendiente' and p_estado in ('confirmado', 'cancelado', 'vencido'))
    or (v_ped.estado = 'confirmado' and p_estado in ('pagado', 'en_preparacion', 'cancelado'))
    or (v_ped.estado = 'pagado' and p_estado in ('en_preparacion', 'cancelado'))
    or (v_ped.estado = 'en_preparacion' and p_estado in ('despachado', 'cancelado'))
    or (v_ped.estado = 'despachado' and p_estado = 'entregado')
  ) then
    raise exception 'No se puede pasar de % a %', v_ped.estado, p_estado using errcode = '22023';
  end if;

  if p_estado = 'cancelado' and coalesce(trim(p_motivo), '') = '' and v_rol <> 'cliente' and v_rol <> 'distribuidor' then
    raise exception 'Indica el motivo de la cancelación' using errcode = '22023';
  end if;

  -- Efectos en inventario
  if p_estado = 'confirmado' then
    for r in select id, variante_id, cantidad from public.pedido_detalle where pedido_id = p_pedido loop
      perform public._mover_stock(r.variante_id, v_almacen, 'reserva', 0, r.cantidad,
        'Reserva pedido ' || v_ped.numero, p_pedido);
      insert into public.pedido_costos (pedido_detalle_id, costo_unitario)
      select r.id, vc.costo_unitario from public.variante_costos vc where vc.variante_id = r.variante_id
      on conflict (pedido_detalle_id) do update set costo_unitario = excluded.costo_unitario;
    end loop;
  elsif p_estado = 'despachado' then
    for r in select variante_id, cantidad from public.pedido_detalle where pedido_id = p_pedido loop
      perform public._mover_stock(r.variante_id, v_almacen, 'despacho', -r.cantidad, -r.cantidad,
        'Despacho pedido ' || v_ped.numero, p_pedido);
    end loop;
  elsif p_estado = 'cancelado' and v_ped.estado in ('confirmado', 'pagado', 'en_preparacion') then
    for r in select variante_id, cantidad from public.pedido_detalle where pedido_id = p_pedido loop
      perform public._mover_stock(r.variante_id, v_almacen, 'liberacion', 0, -r.cantidad,
        'Cancelación pedido ' || v_ped.numero, p_pedido);
    end loop;
  end if;

  update public.pedidos set
    estado = p_estado,
    motivo_cancelacion = case when p_estado in ('cancelado', 'vencido') then coalesce(p_motivo, motivo_cancelacion) else motivo_cancelacion end,
    confirmado_en = case when p_estado = 'confirmado' then now() else confirmado_en end,
    pagado_en = case when p_estado = 'pagado' then now() else pagado_en end,
    despachado_en = case when p_estado = 'despachado' then now() else despachado_en end,
    entregado_en = case when p_estado = 'entregado' then now() else entregado_en end,
    vence_en = case when p_estado <> 'pendiente' then null else vence_en end
  where id = p_pedido;
end $$;

-- Pagos: al cubrir el total, el pedido confirmado pasa a pagado
create or replace function public.registrar_pago(
  p_pedido uuid, p_monto numeric, p_metodo public.metodo_pago, p_referencia text default null, p_fecha date default current_date
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_ped public.pedidos;
  v_pagado numeric;
begin
  if not public.tiene_rol('vendedor', 'admin', 'gerente') then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  select * into v_ped from public.pedidos where id = p_pedido for update;
  if v_ped.estado in ('pendiente', 'cancelado', 'vencido') then
    raise exception 'Confirma el pedido antes de registrar pagos' using errcode = '22023';
  end if;
  insert into public.pagos (pedido_id, monto, metodo, referencia, fecha, registrado_por)
  values (p_pedido, p_monto, p_metodo, p_referencia, p_fecha, auth.uid());

  select sum(monto) into v_pagado from public.pagos where pedido_id = p_pedido;
  if v_ped.estado = 'confirmado' and v_pagado >= v_ped.total then
    perform public.cambiar_estado_pedido(p_pedido, 'pagado');
  end if;
end $$;

-- Despacho: registra agencia y guía y descuenta el stock
create or replace function public.registrar_despacho(
  p_pedido uuid, p_agencia text, p_numero_guia text default null, p_costo numeric default null
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.tiene_rol('almacen', 'vendedor', 'admin', 'gerente') then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  insert into public.despachos (pedido_id, agencia, numero_guia, costo, registrado_por)
  values (p_pedido, p_agencia, p_numero_guia, p_costo, auth.uid());
  perform public.cambiar_estado_pedido(p_pedido, 'despachado');
end $$;

-- Vence pedidos pendientes que nadie confirmó a tiempo (programar cada hora)
create or replace function public.vencer_pedidos() returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r record;
  n int := 0;
begin
  for r in select id from public.pedidos where estado = 'pendiente' and vence_en < now() for update skip locked loop
    update public.pedidos set estado = 'vencido', motivo_cancelacion = 'Venció sin confirmar', vence_en = null
     where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Repetir un pedido anterior: devuelve los ítems para cargarlos al carrito
create or replace function public.items_para_repetir(p_pedido uuid)
returns table (variante_id uuid, cantidad int)
language sql stable security definer set search_path = public, pg_temp as $$
  select d.variante_id, d.cantidad
    from public.pedido_detalle d
    join public.pedidos p on p.id = d.pedido_id
   where d.pedido_id = p_pedido
     and (p.empresa_id = public.empresa_actual() or public.es_personal())
$$;

-- ---------------------------------------------------------------------
-- Dashboard comercial
-- ---------------------------------------------------------------------
create or replace function public.dashboard_resumen(p_desde date default ((now() at time zone 'America/Lima')::date - 30), p_hasta date default (now() at time zone 'America/Lima')::date)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v jsonb;
  v_fin boolean := public.ve_finanzas();
begin
  if not public.es_personal() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  with ventas as (
    select p.* from public.pedidos p
     where p.estado in ('confirmado', 'pagado', 'en_preparacion', 'despachado', 'entregado')
       and (coalesce(p.confirmado_en, p.created_at) at time zone 'America/Lima')::date between p_desde and p_hasta
  )
  select jsonb_build_object(
    'ventas_total', coalesce((select sum(total) from ventas), 0),
    'ventas_hoy', coalesce((select sum(total) from ventas where (coalesce(confirmado_en, created_at) at time zone 'America/Lima')::date = (now() at time zone 'America/Lima')::date), 0),
    'pedidos_confirmados', (select count(*) from ventas),
    'ticket_promedio', coalesce((select round(avg(total), 2) from ventas), 0),
    'pedidos_pendientes', (select count(*) from public.pedidos where estado = 'pendiente'),
    'pedidos_por_despachar', (select count(*) from public.pedidos where estado in ('confirmado', 'pagado', 'en_preparacion')),
    'por_cobrar', coalesce((select sum(p.total - coalesce((select sum(monto) from public.pagos g where g.pedido_id = p.id), 0))
                             from public.pedidos p where p.estado in ('confirmado', 'en_preparacion', 'despachado', 'entregado')), 0),
    'ventas_por_canal', coalesce((select jsonb_agg(jsonb_build_object('canal', canal, 'total', t, 'pedidos', n) order by t desc)
                                    from (select canal, sum(total) t, count(*) n from ventas group by canal) x), '[]'::jsonb),
    'ventas_por_dia', coalesce((select jsonb_agg(jsonb_build_object('fecha', d, 'total', t) order by d)
                                  from (select (coalesce(confirmado_en, created_at) at time zone 'America/Lima')::date d, sum(total) t from ventas group by 1) x), '[]'::jsonb),
    'ventas_por_region', coalesce((select jsonb_agg(jsonb_build_object('departamento', dep, 'total', t) order by t desc)
                                     from (select coalesce(direccion_entrega->>'departamento', 'Sin dato') dep, sum(total) t from ventas group by 1) x), '[]'::jsonb),
    'mas_vendidos', coalesce((select jsonb_agg(x order by x.unidades desc) from (
                       select d.sku, d.descripcion, sum(d.cantidad) unidades, sum(d.subtotal) total
                         from public.pedido_detalle d join ventas p on p.id = d.pedido_id
                        group by d.sku, d.descripcion order by 3 desc limit 10) x), '[]'::jsonb),
    'stock_bajo', coalesce((select jsonb_agg(x) from (
                       select v.sku, pr.nombre || ' · ' || v.nombre descripcion, s.fisico - s.reservado disponible, s.minimo_alerta
                         from public.stock s join public.variantes v on v.id = s.variante_id
                         join public.productos pr on pr.id = v.producto_id
                        where v.activa and s.fisico - s.reservado <= s.minimo_alerta
                        order by s.fisico - s.reservado limit 20) x), '[]'::jsonb),
    'clientes_activos', (select count(distinct empresa_id) from ventas),
    'clientes_recurrentes', (select count(*) from (select empresa_id from ventas group by empresa_id having count(*) >= 2) x),
    'margen_bruto', case when v_fin then (
        select round(sum(d.subtotal - d.cantidad * coalesce(pc.costo_unitario, vc.costo_unitario, 0)), 2)
          from public.pedido_detalle d join ventas p on p.id = d.pedido_id
          left join public.pedido_costos pc on pc.pedido_detalle_id = d.id
          left join public.variante_costos vc on vc.variante_id = d.variante_id) end,
    'margen_bruto_pct', case when v_fin then (
        select round(sum(d.subtotal - d.cantidad * coalesce(pc.costo_unitario, vc.costo_unitario, 0)) / nullif(sum(d.subtotal), 0) * 100, 1)
          from public.pedido_detalle d join ventas p on p.id = d.pedido_id
          left join public.pedido_costos pc on pc.pedido_detalle_id = d.id
          left join public.variante_costos vc on vc.variante_id = d.variante_id) end,
    'capital_en_inventario', case when v_fin then (
        select round(sum(greatest(s.fisico, 0) * vc.costo_unitario), 2)
          from public.stock s join public.variante_costos vc on vc.variante_id = s.variante_id) end
  ) into v;
  return v;
end $$;

-- ---------------------------------------------------------------------
-- Libro de Reclamaciones (obligatorio en Perú)
-- ---------------------------------------------------------------------
create sequence public.reclamaciones_numero_seq;
create table public.reclamaciones (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique default (to_char(now(), 'YYYY') || '-' || lpad(nextval('public.reclamaciones_numero_seq')::text, 6, '0')),
  tipo text not null check (tipo in ('reclamo', 'queja')),
  nombre text not null,
  tipo_documento text not null,
  numero_documento text not null,
  email text not null,
  telefono text,
  domicilio text,
  menor_de_edad boolean not null default false,
  apoderado text,
  bien_tipo text not null check (bien_tipo in ('producto', 'servicio')),
  monto_reclamado numeric(12,2),
  descripcion_bien text not null,
  detalle text not null,
  pedido_consumidor text not null,
  estado text not null default 'recibido' check (estado in ('recibido', 'en_proceso', 'respondido')),
  respuesta text,
  respondido_en timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Auditoría
-- ---------------------------------------------------------------------
create table public.auditoria (
  id bigint generated always as identity primary key,
  tabla text not null,
  registro_id text,
  accion text not null,
  antes jsonb,
  despues jsonb,
  usuario_id uuid,
  created_at timestamptz not null default now()
);
create index on public.auditoria (tabla, created_at desc);

create or replace function public.auditar() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id text;
begin
  v_id := coalesce(
    case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end ->> 'id',
    case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end ->> 'variante_id'
  );
  insert into public.auditoria (tabla, registro_id, accion, antes, despues, usuario_id)
  values (tg_table_name, v_id, tg_op,
          case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
          auth.uid());
  return coalesce(new, old);
end $$;

create trigger auditar_escalas after insert or update or delete on public.escalas_precio
  for each row execute function public.auditar();
create trigger auditar_costos after insert or update or delete on public.variante_costos
  for each row execute function public.auditar();
create trigger auditar_pedidos after update on public.pedidos
  for each row when (old.estado is distinct from new.estado or old.descuento is distinct from new.descuento
                     or old.costo_envio is distinct from new.costo_envio)
  execute function public.auditar();
create trigger auditar_perfiles after update on public.perfiles
  for each row when (old.rol is distinct from new.rol or old.activo is distinct from new.activo
                     or old.empresa_id is distinct from new.empresa_id)
  execute function public.auditar();
create trigger auditar_empresas after update on public.empresas
  for each row when (old.categoria_comercial is distinct from new.categoria_comercial
                     or old.lista_precio_id is distinct from new.lista_precio_id)
  execute function public.auditar();
create trigger auditar_configuracion after update on public.configuracion
  for each row execute function public.auditar();

-- ---------------------------------------------------------------------
-- Seguridad por fila (RLS)
-- ---------------------------------------------------------------------
alter table public.configuracion enable row level security;
alter table public.listas_precio enable row level security;
alter table public.empresas enable row level security;
alter table public.perfiles enable row level security;
alter table public.direcciones enable row level security;
alter table public.marcas enable row level security;
alter table public.categorias enable row level security;
alter table public.colecciones enable row level security;
alter table public.producto_colecciones enable row level security;
alter table public.atributos enable row level security;
alter table public.unidades_venta enable row level security;
alter table public.productos enable row level security;
alter table public.variantes enable row level security;
alter table public.variante_costos enable row level security;
alter table public.imagenes enable row level security;
alter table public.escalas_precio enable row level security;
alter table public.almacenes enable row level security;
alter table public.stock enable row level security;
alter table public.movimientos_inventario enable row level security;
alter table public.pedidos enable row level security;
alter table public.pedido_detalle enable row level security;
alter table public.pedido_costos enable row level security;
alter table public.pagos enable row level security;
alter table public.despachos enable row level security;
alter table public.reclamaciones enable row level security;
alter table public.auditoria enable row level security;

-- Configuración
create policy "personal lee configuración" on public.configuracion for select using (public.es_personal());
create policy "gerencia edita configuración" on public.configuracion for update using (public.ve_finanzas()) with check (public.ve_finanzas());

-- Catálogo público: lectura para todos; escritura solo admin y gerencia
create policy "todos leen marcas activas" on public.marcas for select using (activa or public.es_personal());
create policy "admin gestiona marcas" on public.marcas for all using (public.ve_finanzas()) with check (public.ve_finanzas());

create policy "todos leen categorías activas" on public.categorias for select using (activa or public.es_personal());
create policy "admin gestiona categorías" on public.categorias for all using (public.ve_finanzas()) with check (public.ve_finanzas());

create policy "todos leen colecciones activas" on public.colecciones for select using (activa or public.es_personal());
create policy "admin gestiona colecciones" on public.colecciones for all using (public.ve_finanzas()) with check (public.ve_finanzas());

create policy "todos leen producto_colecciones" on public.producto_colecciones for select using (true);
create policy "admin gestiona producto_colecciones" on public.producto_colecciones for all using (public.ve_finanzas()) with check (public.ve_finanzas());

create policy "todos leen atributos" on public.atributos for select using (true);
create policy "admin gestiona atributos" on public.atributos for all using (public.ve_finanzas()) with check (public.ve_finanzas());

create policy "todos leen unidades" on public.unidades_venta for select using (true);
create policy "admin gestiona unidades" on public.unidades_venta for all using (public.ve_finanzas()) with check (public.ve_finanzas());

create policy "todos leen productos publicados" on public.productos for select
  using (estado = 'publicado' or public.es_personal());
create policy "admin gestiona productos" on public.productos for all using (public.ve_finanzas()) with check (public.ve_finanzas());

create policy "todos leen variantes publicadas" on public.variantes for select
  using (public.es_personal() or (activa and exists (
    select 1 from public.productos p where p.id = producto_id and p.estado = 'publicado')));
create policy "admin gestiona variantes" on public.variantes for all using (public.ve_finanzas()) with check (public.ve_finanzas());

create policy "todos leen imágenes" on public.imagenes for select using (true);
create policy "admin gestiona imágenes" on public.imagenes for all using (public.ve_finanzas()) with check (public.ve_finanzas());

create policy "finanzas lee costos" on public.variante_costos for select using (public.ve_finanzas());
create policy "finanzas gestiona costos" on public.variante_costos for all using (public.ve_finanzas()) with check (public.ve_finanzas());

-- Listas y escalas: la general es pública; las demás solo para quien le corresponden
create policy "lee listas permitidas" on public.listas_precio for select
  using (not requiere_registro or public.es_personal() or id = public.lista_precio_actual());
create policy "admin gestiona listas" on public.listas_precio for all using (public.ve_finanzas()) with check (public.ve_finanzas());

create policy "lee escalas permitidas" on public.escalas_precio for select
  using (public.es_personal()
         or lista_id = public.lista_precio_actual()
         or exists (select 1 from public.listas_precio l where l.id = lista_id and not l.requiere_registro));
create policy "admin gestiona escalas" on public.escalas_precio for all using (public.ve_finanzas()) with check (public.ve_finanzas());

-- Usuarios y empresas
create policy "cada uno lee su perfil" on public.perfiles for select
  using (id = auth.uid() or public.es_personal());
create policy "cada uno edita su perfil" on public.perfiles for update
  using (id = auth.uid() or public.ve_finanzas()) with check (id = auth.uid() or public.ve_finanzas());

create policy "lee su empresa" on public.empresas for select
  using (id = public.empresa_actual() or public.es_personal());
create policy "edita su empresa" on public.empresas for update
  using (id = public.empresa_actual() or public.tiene_rol('vendedor', 'admin', 'gerente'))
  with check (id = public.empresa_actual() or public.tiene_rol('vendedor', 'admin', 'gerente'));
create policy "ventas crea empresas" on public.empresas for insert
  with check (public.tiene_rol('vendedor', 'admin', 'gerente'));

create policy "gestiona sus direcciones" on public.direcciones for all
  using (empresa_id = public.empresa_actual() or public.tiene_rol('vendedor', 'admin', 'gerente'))
  with check (empresa_id = public.empresa_actual() or public.tiene_rol('vendedor', 'admin', 'gerente'));
create policy "personal lee direcciones" on public.direcciones for select using (public.es_personal());

-- Inventario: solo lectura para el personal; cambios por funciones
create policy "personal lee almacenes" on public.almacenes for select using (public.es_personal());
create policy "admin gestiona almacenes" on public.almacenes for all using (public.ve_finanzas()) with check (public.ve_finanzas());
create policy "personal lee stock" on public.stock for select using (public.es_personal());
create policy "almacén fija mínimos" on public.stock for update
  using (public.tiene_rol('almacen', 'admin', 'gerente')) with check (public.tiene_rol('almacen', 'admin', 'gerente'));
create policy "personal lee movimientos" on public.movimientos_inventario for select
  using (public.tiene_rol('almacen', 'admin', 'gerente'));

-- Pedidos: el cliente ve los de su empresa; el personal ve todos
create policy "lee pedidos propios" on public.pedidos for select
  using (empresa_id = public.empresa_actual() or public.es_personal());
create policy "lee detalle propio" on public.pedido_detalle for select
  using (public.es_personal() or exists (
    select 1 from public.pedidos p where p.id = pedido_id and p.empresa_id = public.empresa_actual()));
create policy "finanzas lee costos de pedido" on public.pedido_costos for select using (public.ve_finanzas());
create policy "lee pagos propios" on public.pagos for select
  using (public.es_personal() or exists (
    select 1 from public.pedidos p where p.id = pedido_id and p.empresa_id = public.empresa_actual()));
create policy "lee despachos propios" on public.despachos for select
  using (public.es_personal() or exists (
    select 1 from public.pedidos p where p.id = pedido_id and p.empresa_id = public.empresa_actual()));

-- Reclamaciones: cualquiera registra; solo admin y gerencia leen y responden
create policy "cualquiera registra reclamo" on public.reclamaciones for insert with check (estado = 'recibido' and respuesta is null);
create policy "admin lee reclamos" on public.reclamaciones for select using (public.ve_finanzas());
create policy "admin responde reclamos" on public.reclamaciones for update using (public.ve_finanzas()) with check (public.ve_finanzas());

create policy "finanzas lee auditoría" on public.auditoria for select using (public.ve_finanzas());

-- Escrituras directas bloqueadas en tablas que solo cambian por funciones
revoke insert, update, delete on public.pedidos, public.pedido_detalle, public.pedido_costos,
  public.pagos, public.despachos, public.movimientos_inventario, public.auditoria
  from anon, authenticated;
revoke insert, delete on public.stock from anon, authenticated;
revoke update on public.stock from anon, authenticated;
grant update (minimo_alerta) on public.stock to authenticated;
revoke insert, delete on public.perfiles from anon, authenticated;
revoke update, insert, delete on public.configuracion from anon;

-- Funciones: quién puede ejecutarlas
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.rol_actual(), public.tiene_rol(public.rol_usuario[]), public.es_personal(),
  public.ve_finanzas(), public.empresa_actual(), public.lista_precio_actual(),
  public.precio_unitario(uuid, int, uuid), public.disponibilidad(uuid[]),
  public.cotizar(jsonb, uuid)
  to anon, authenticated;
grant execute on function
  public.completar_registro(text, text, text, text, text, text, text, text, text, text),
  public.crear_pedido(jsonb, jsonb, text, public.canal_venta, uuid),
  public.cambiar_estado_pedido(uuid, public.estado_pedido, text),
  public.registrar_pago(uuid, numeric, public.metodo_pago, text, date),
  public.registrar_despacho(uuid, text, text, numeric),
  public.registrar_movimiento(uuid, public.tipo_movimiento, int, text, uuid, boolean),
  public.aplicar_descuento(uuid, numeric, numeric),
  public.items_para_repetir(uuid),
  public.dashboard_resumen(date, date)
  to authenticated;
-- Las funciones de trigger y las internas (_mover_stock, _margen_pedido_pct,
-- vencer_pedidos, almacen_principal) no se exponen; vencer_pedidos se programa con pg_cron.

-- ---------------------------------------------------------------------
-- Datos base (no son de demostración)
-- ---------------------------------------------------------------------
insert into public.listas_precio (codigo, nombre, requiere_registro) values
  ('general', 'Precio general con escalas por volumen', false),
  ('distribuidor', 'Precio distribuidor', true);

insert into public.unidades_venta (codigo, nombre, unidades) values
  ('UND', 'Unidad', 1), ('PAQ', 'Paquete', 1), ('DOC', 'Docena', 12), ('CAJA', 'Caja', 1);

insert into public.atributos (codigo, nombre, orden) values
  ('medida', 'Medida', 1), ('color', 'Color', 2), ('diseno', 'Diseño', 3),
  ('material', 'Material', 4), ('gramaje', 'Gramaje', 5);

insert into public.almacenes (nombre, principal) values ('Almacén principal', true);

insert into public.marcas (nombre, slug, orden) values
  ('Lima Mayoristas', 'lima-mayoristas', 1), ('Goldsun', 'goldsun', 2);
