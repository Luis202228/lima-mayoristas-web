-- =====================================================================
-- Editor visual de páginas (arrastrar y soltar)
-- Cada página guarda un borrador (lo que se edita) y la versión publicada
-- (lo que ven los clientes). Cada publicación queda en el historial.
-- =====================================================================
create table public.paginas (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  titulo text not null,
  borrador jsonb,
  publicado jsonb,
  borrador_actualizado_en timestamptz,
  publicado_en timestamptz,
  publicado_por uuid references public.perfiles(id) on delete set null
);

create table public.paginas_versiones (
  id bigint generated always as identity primary key,
  slug text not null references public.paginas(slug) on delete cascade,
  datos jsonb not null,
  publicado_por uuid references public.perfiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index paginas_versiones_slug on public.paginas_versiones (slug, id desc);

insert into public.paginas (slug, titulo) values ('inicio', 'Página de inicio');

alter table public.paginas enable row level security;
alter table public.paginas_versiones enable row level security;

-- Solo administración y gerencia ven y editan borradores e historial
create policy "admin lee páginas" on public.paginas for select using (public.ve_finanzas());
create policy "admin edita páginas" on public.paginas for update using (public.ve_finanzas()) with check (public.ve_finanzas());
create policy "admin lee versiones" on public.paginas_versiones for select using (public.ve_finanzas());
revoke insert, delete on public.paginas from anon, authenticated;
revoke insert, update, delete on public.paginas_versiones from anon, authenticated;
-- Los campos de publicación solo se cambian con publicar_pagina()
revoke update on public.paginas from anon, authenticated;
grant update (borrador, borrador_actualizado_en) on public.paginas to authenticated;

-- Lo publicado es público (lo leen los visitantes)
create or replace function public.pagina_publicada(p_slug text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select publicado from public.paginas where slug = p_slug;
$$;

create or replace function public.publicar_pagina(p_slug text, p_datos jsonb) returns timestamptz
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_ahora timestamptz := now();
begin
  if not public.ve_finanzas() then
    raise exception 'Solo administración y gerencia pueden publicar cambios en la tienda' using errcode = '42501';
  end if;
  if p_datos is null or jsonb_typeof(p_datos -> 'content') <> 'array' then
    raise exception 'Página vacía o inválida' using errcode = '22023';
  end if;
  update public.paginas
     set publicado = p_datos, borrador = p_datos, borrador_actualizado_en = v_ahora,
         publicado_en = v_ahora, publicado_por = auth.uid()
   where slug = p_slug;
  if not found then
    raise exception 'Página no encontrada' using errcode = 'P0002';
  end if;
  insert into public.paginas_versiones (slug, datos, publicado_por) values (p_slug, p_datos, auth.uid());
  -- Se guardan las últimas 30 versiones
  delete from public.paginas_versiones
   where slug = p_slug and id not in (select id from public.paginas_versiones where slug = p_slug order by id desc limit 30);
  return v_ahora;
end $$;

revoke execute on function public.pagina_publicada(text) from public;
revoke execute on function public.publicar_pagina(text, jsonb) from public, anon;
grant execute on function public.pagina_publicada(text) to anon, authenticated;
grant execute on function public.publicar_pagina(text, jsonb) to authenticated;
