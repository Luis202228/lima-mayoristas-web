-- =====================================================================
-- DATOS DE DEMOSTRACIÓN (es_demo = true)
-- Sirven para ver la tienda funcionando mientras llegan los productos
-- reales. Se borran todos con:  select public.borrar_datos_demo();
-- =====================================================================

insert into public.categorias (nombre, slug, descripcion, orden) values
  ('Cobertores piel con carnero', 'cobertores-piel-con-carnero', 'Abrigo extra para el invierno, suaves por ambos lados.', 1),
  ('Cobertores acolchados', 'cobertores-acolchados', 'Gruesos, reversibles y fáciles de lavar.', 2),
  ('Cobertores delgados', 'cobertores-delgados', 'Livianos para todo el año.', 3),
  ('Juegos de sábanas', 'juegos-de-sabanas', 'Sábana ajustable, sábana superior y fundas.', 4),
  ('Edredones', 'edredones', 'Edredones y cubrecamas para todas las medidas.', 5),
  ('Almohadas', 'almohadas', 'Almohadas de fibra siliconada.', 6)
on conflict (slug) do nothing;

insert into public.colecciones (nombre, slug, descripcion) values
  ('Invierno 2027', 'invierno-2027', 'Lo más abrigador para la temporada de frío.')
on conflict (slug) do nothing;

do $$
declare
  v_lista uuid := (select id from public.listas_precio where codigo = 'general');
  v_dist uuid := (select id from public.listas_precio where codigo = 'distribuidor');
  v_und uuid := (select id from public.unidades_venta where codigo = 'UND');
  v_alm uuid := (select id from public.almacenes where principal);
  v_prod uuid;
  v_var uuid;
  p record;
  m record;
  c text;
  i int := 0;
begin
  for p in
    select * from (values
      ('Cobertor piel con carnero Goldsun', 'cobertores-piel-con-carnero', 'goldsun', true, true,
       'Cobertor de microfibra con reverso de piel de carnero. Abriga sin pesar.', '100% poliéster', array['Gris','Vino','Azul noche'], 72.0),
      ('Cobertor piel con carnero estampado', 'cobertores-piel-con-carnero', 'lima-mayoristas', false, true,
       'Estampados de temporada con reverso tipo carnero.', '100% poliéster', array['Floral','Geométrico'], 64.0),
      ('Cobertor acolchado reversible', 'cobertores-acolchados', 'goldsun', true, true,
       'Acolchado de dos caras, relleno de fibra siliconada.', 'Exterior microfibra, relleno fibra siliconada', array['Beige','Gris perla'], 79.0),
      ('Cobertor acolchado infantil', 'cobertores-acolchados', 'lima-mayoristas', false, false,
       'Diseños infantiles, suave y liviano.', '100% poliéster', array['Rosado','Celeste'], 52.0),
      ('Cobertor delgado flannel', 'cobertores-delgados', 'lima-mayoristas', true, false,
       'Flannel suave para entretiempo.', '100% poliéster', array['Marrón','Verde'], 34.0),
      ('Juego de sábanas microfibra', 'juegos-de-sabanas', 'goldsun', false, true,
       'Sábana ajustable, sábana superior y dos fundas.', 'Microfibra 90 g/m²', array['Blanco','Gris','Azul'], 39.0),
      ('Edredón doble faz', 'edredones', 'goldsun', true, false,
       'Edredón con dos fundas decorativas.', 'Microfibra, relleno 200 g/m²', array['Arena','Gris'], 95.0),
      ('Almohada fibra siliconada', 'almohadas', 'lima-mayoristas', false, false,
       'Almohada antialérgica, mantiene su forma.', 'Funda poliéster, relleno fibra siliconada', array['Blanco'], 14.0)
    ) as t(nombre, cat, marca, nuevo, destacado, descr, comp, colores, base)
  loop
    i := i + 1;
    insert into public.productos (nombre, slug, marca_id, categoria_id, descripcion, composicion,
        beneficios, cuidados, contenido_paquete, es_nuevo, destacado, estado, es_demo)
    values (p.nombre,
            lower(regexp_replace(translate(p.nombre, 'áéíóúñ', 'aeioun'), '[^a-zA-Z0-9]+', '-', 'g')),
            (select id from public.marcas where slug = p.marca),
            (select id from public.categorias where slug = p.cat),
            p.descr, p.comp,
            array['Precio directo de fábrica', 'Despacho en 24 a 48 horas', 'Ideal para reventa'],
            'Lavar a máquina en agua fría. No usar lejía. Secar a la sombra.',
            '1 unidad en bolsa con cierre',
            p.nuevo, p.destacado, 'publicado', true)
    returning id into v_prod;

    for m in
      select * from (values ('1.5 plazas', 0.85, 'P15'), ('2 plazas', 1.0, 'P2'), ('Queen', 1.2, 'QN'))
        as t(medida, factor, cod)
      where p.cat <> 'almohadas' or t.cod = 'P2'
    loop
      foreach c in array p.colores loop
        insert into public.variantes (producto_id, sku, nombre, atributos, unidad_venta_id, minimo_compra, es_demo)
        values (v_prod,
                'DEMO-' || lpad(i::text, 2, '0') || '-' || m.cod || '-' || upper(left(translate(c, 'áéíóú ', 'aeiou'), 3)),
                case when p.cat = 'almohadas' then c else m.medida || ' · ' || c end,
                case when p.cat = 'almohadas' then jsonb_build_object('color', c)
                     else jsonb_build_object('medida', m.medida, 'color', c) end,
                v_und, 1, true)
        returning id into v_var;

        -- Escalas: 1-5 precio menor, 6+ mayorista, 12+ volumen
        insert into public.escalas_precio (lista_id, variante_id, cantidad_min, precio) values
          (v_lista, v_var, 1, round(p.base * m.factor * 1.30, 1) - 0.1),
          (v_lista, v_var, 6, round(p.base * m.factor, 1)),
          (v_lista, v_var, 12, round(p.base * m.factor * 0.94, 1)),
          (v_dist, v_var, 1, round(p.base * m.factor * 0.90, 1));

        insert into public.variante_costos (variante_id, costo_unitario)
        values (v_var, round(p.base * m.factor * 0.62, 2));

        perform public._mover_stock(v_var, v_alm, 'entrada', 20 + (i * 37 + length(c) * 11) % 140, 0,
          'Stock inicial (demo)');
        update public.stock set minimo_alerta = 12 where variante_id = v_var;
      end loop;
    end loop;
  end loop;

  -- Una variante agotada para ver ese estado
  select id into v_var from public.variantes where sku like 'DEMO-02-QN-%' order by sku limit 1;
  perform public._mover_stock(v_var, v_alm, 'salida',
    -(select fisico from public.stock where variante_id = v_var), 0, 'Agotado (demo)');

  insert into public.producto_colecciones (producto_id, coleccion_id)
  select pr.id, (select id from public.colecciones where slug = 'invierno-2027')
    from public.productos pr join public.categorias c on c.id = pr.categoria_id
   where c.slug in ('cobertores-piel-con-carnero', 'cobertores-acolchados', 'edredones');
end $$;

-- Borra todo lo marcado como demostración (ejecutar antes del lanzamiento)
create or replace function public.borrar_datos_demo() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is not null and not public.tiene_rol('gerente') then
    raise exception 'Solo gerencia puede borrar los datos de demostración' using errcode = '42501';
  end if;
  delete from public.pedidos where es_demo or id in (
    select d.pedido_id from public.pedido_detalle d join public.variantes v on v.id = d.variante_id where v.es_demo);
  delete from public.movimientos_inventario where variante_id in (select id from public.variantes where es_demo);
  delete from public.productos where es_demo;
  delete from public.empresas where es_demo;
end $$;
revoke execute on function public.borrar_datos_demo() from public, anon, authenticated;
