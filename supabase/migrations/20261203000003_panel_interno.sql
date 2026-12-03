-- Reemplaza las escalas de una variante en una sola transacción.
-- SECURITY INVOKER: se aplican RLS (solo admin/gerente) y la regla de margen mínimo;
-- si una escala falla, se conservan las anteriores.
create or replace function public.guardar_escalas(p_variante uuid, p_lista text, p_escalas jsonb)
returns void
language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_lista uuid := (select id from public.listas_precio where codigo = p_lista);
begin
  if v_lista is null then
    raise exception 'Lista de precios no encontrada' using errcode = 'P0002';
  end if;
  delete from public.escalas_precio where variante_id = p_variante and lista_id = v_lista;
  insert into public.escalas_precio (lista_id, variante_id, cantidad_min, precio)
  select v_lista, p_variante, (e->>'cantidad_min')::int, (e->>'precio')::numeric
    from jsonb_array_elements(coalesce(p_escalas, '[]'::jsonb)) e;
end $$;
revoke execute on function public.guardar_escalas(uuid, text, jsonb) from public, anon;
grant execute on function public.guardar_escalas(uuid, text, jsonb) to authenticated;

-- Relación de movimientos con su pedido (para mostrar el número de pedido en el historial)
alter table public.movimientos_inventario
  add constraint movimientos_inventario_pedido_id_fkey
  foreign key (pedido_id) references public.pedidos(id) on delete set null;

-- Solo gerencia puede dar o quitar los roles admin y gerente (evita que un admin se suba a gerente)
create or replace function public.proteger_campos_perfil() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if current_user in ('authenticated', 'anon') then
    if not public.tiene_rol('admin', 'gerente') then
      if new.rol is distinct from old.rol or new.activo is distinct from old.activo
         or new.empresa_id is distinct from old.empresa_id then
        raise exception 'No autorizado para cambiar rol, estado o empresa' using errcode = '42501';
      end if;
    elsif not public.tiene_rol('gerente')
          and (new.rol is distinct from old.rol or new.activo is distinct from old.activo)
          and (new.rol in ('admin', 'gerente') or old.rol in ('admin', 'gerente')) then
      raise exception 'Solo gerencia puede asignar o quitar los roles de administración y gerencia' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

-- Fechas del negocio en hora de Lima (pagos, despachos, reclamos usan current_date)
alter database postgres set timezone to 'America/Lima';
