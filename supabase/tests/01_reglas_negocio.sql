-- Pruebas de reglas de negocio y permisos. Se ejecutan sobre una base local
-- con 00_stub_supabase.sql + migraciones + seed.sql. Todo corre dentro de una
-- transacción que se revierte al final.
\set ON_ERROR_STOP 1
\o /dev/null
begin;

-- Usuarios de prueba
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.pe', '{"nombre":"Cliente A"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.pe', '{"nombre":"Cliente B"}'),
  ('00000000-0000-0000-0000-0000000000a1', 'v@test.pe', '{"nombre":"Vendedora"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'al@test.pe', '{"nombre":"Almacén"}'),
  ('00000000-0000-0000-0000-0000000000a3', 'g@test.pe', '{"nombre":"Gerente"}');
update public.perfiles set rol = 'vendedor' where id = '00000000-0000-0000-0000-0000000000a1';
update public.perfiles set rol = 'almacen'  where id = '00000000-0000-0000-0000-0000000000a2';
update public.perfiles set rol = 'gerente'  where id = '00000000-0000-0000-0000-0000000000a3';

create temp table resultados (prueba text, ok boolean, detalle text);
grant all on resultados to anon, authenticated;

-- Utilidad: ejecutar como un usuario
create or replace function pg_temp.como(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_uid, ''), true);
  if p_uid is null then execute 'set local role anon'; else execute 'set local role authenticated'; end if;
end $$;
create or replace function pg_temp.ok(p text, c boolean, d text default null) returns void language sql as $$
  insert into resultados values (p, c, d);
$$;

-- ---------- Visitante ----------
select pg_temp.como(null);
select pg_temp.ok('Visitante ve 8 productos publicados', (select count(*) from public.productos) = 8);
select pg_temp.ok('Visitante NO ve costos', (select count(*) from public.variante_costos) = 0);
select pg_temp.ok('Visitante NO ve stock exacto', (select count(*) from public.stock) = 0);
select pg_temp.ok('Visitante ve escalas de la lista general',
  (select count(*) from public.escalas_precio) = (select count(*) from public.variantes) * 3);
select pg_temp.ok('Visitante ve disponibilidad sin cantidad',
  (select bool_and(disponible is null) from public.disponibilidad(array(select id from public.variantes))));
do $$ begin
  perform public.crear_pedido('[]'::jsonb);
  perform pg_temp.ok('Visitante no puede crear pedido', false);
exception when insufficient_privilege then perform pg_temp.ok('Visitante no puede crear pedido', true);
end $$;
reset role;

-- ---------- Precios por escala ----------
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
do $$
declare v uuid; p1 numeric; p6 numeric; p12 numeric;
begin
  select id into v from public.variantes where sku = 'DEMO-01-P2-GRI';
  select precio_unitario into p1 from public.cotizar(jsonb_build_array(jsonb_build_object('variante_id', v, 'cantidad', 1)));
  select precio_unitario into p6 from public.cotizar(jsonb_build_array(jsonb_build_object('variante_id', v, 'cantidad', 7)));
  select precio_unitario into p12 from public.cotizar(jsonb_build_array(jsonb_build_object('variante_id', v, 'cantidad', 12)));
  perform pg_temp.ok('Escalas: 1 und > 6 und > 12 und', p1 > p6 and p6 > p12, p1 || ' / ' || p6 || ' / ' || p12);
end $$;

-- ---------- Registro ----------
do $$ begin
  perform public.completar_registro('Ana', '987654321', 'RUC', '123', 'X SAC');
  perform pg_temp.ok('RUC inválido rechazado', false);
exception when others then perform pg_temp.ok('RUC inválido rechazado', sqlerrm like '%11 dígitos%');
end $$;
select public.completar_registro('Ana Pérez', '987654321', 'RUC', '20123456789', 'Comercial Ana SAC', 'Tienda Ana',
  'Av. Grau 123', 'La Victoria', 'Lima', 'Lima');
do $$ begin
  update public.perfiles set rol = 'gerente' where id = auth.uid();
  perform pg_temp.ok('Cliente no puede subirse de rol', false);
exception when insufficient_privilege then perform pg_temp.ok('Cliente no puede subirse de rol', true);
end $$;
do $$ begin
  update public.empresas set categoria_comercial = 'distribuidor' where id = public.empresa_actual();
  perform pg_temp.ok('Cliente no puede hacerse distribuidor', false);
exception when insufficient_privilege then perform pg_temp.ok('Cliente no puede hacerse distribuidor', true);
end $$;
do $$ declare n int; begin
  update public.empresas set nombre_comercial = 'Tienda Ana 2' where id = public.empresa_actual();
  get diagnostics n = row_count;
  perform pg_temp.ok('Cliente puede editar su nombre comercial', n = 1);
end $$;

-- ---------- Pedido del cliente A ----------
do $$
declare v uuid; v_stock int; ped uuid;
begin
  select id into v from public.variantes where sku = 'DEMO-01-P2-GRI';
  -- más del stock
  begin
    perform public.crear_pedido(jsonb_build_array(jsonb_build_object('variante_id', v, 'cantidad', 99999)));
    perform pg_temp.ok('No se puede pedir más del stock', false);
  exception when others then perform pg_temp.ok('No se puede pedir más del stock', sqlerrm like '%disponibles%', sqlerrm);
  end;
  ped := public.crear_pedido(jsonb_build_array(jsonb_build_object('variante_id', v, 'cantidad', 6)),
                             '{"departamento":"Junín"}'::jsonb, 'Prueba');
  perform pg_temp.ok('Pedido creado como pendiente',
    (select estado = 'pendiente' and canal = 'web' and numero like 'LM-%' from public.pedidos where id = ped));
  perform pg_temp.ok('Total calculado en servidor = 6 x precio escala 6',
    (select total = 6 * (select precio from public.escalas_precio e join public.listas_precio l on l.id = e.lista_id
                          where l.codigo = 'general' and e.variante_id = v and e.cantidad_min = 6)
       from public.pedidos where id = ped));
  perform set_config('test.pedido', ped::text, false);
end $$;
do $$ begin
  update public.pedidos set descuento = 100;
  perform pg_temp.ok('Cliente no puede editar pedidos directamente', false);
exception when insufficient_privilege then perform pg_temp.ok('Cliente no puede editar pedidos directamente', true);
end $$;
do $$ begin
  perform public.cambiar_estado_pedido(current_setting('test.pedido')::uuid, 'confirmado');
  perform pg_temp.ok('Cliente no puede confirmar su pedido', false);
exception when insufficient_privilege then perform pg_temp.ok('Cliente no puede confirmar su pedido', true);
end $$;
reset role;

-- ---------- Cliente B no ve pedidos de A ----------
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select public.completar_registro('Beto', '912345678', 'DNI', '44556677', 'Beto Ramos');
select pg_temp.ok('Cliente B no ve pedidos de A', (select count(*) from public.pedidos) = 0);
select pg_temp.ok('Cliente B no ve empresa de A', (select count(*) from public.empresas) = 1);
do $$ begin
  perform public.completar_registro('Otro', '9', 'RUC', '20123456789', 'Copia SAC');
  perform pg_temp.ok('No se puede registrar dos veces / RUC ajeno', false);
exception when others then perform pg_temp.ok('No se puede registrar dos veces / RUC ajeno', true, sqlerrm);
end $$;
reset role;

-- ---------- Vendedora: confirmar, descuento, pago ----------
select count(*) as n_ped from public.pedidos \gset
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select pg_temp.ok('Vendedora ve todos los pedidos', (select count(*) from public.pedidos) = :n_ped);
select pg_temp.ok('Vendedora NO ve costos', (select count(*) from public.variante_costos) = 0);
select pg_temp.ok('Vendedora NO ve margen en dashboard', (select public.dashboard_resumen()->>'margen_bruto') is null);
do $$
declare ped uuid := current_setting('test.pedido')::uuid; v uuid; antes int; despues int;
begin
  select variante_id into v from public.pedido_detalle where pedido_id = ped;
  select reservado into antes from public.stock where variante_id = v;
  perform public.cambiar_estado_pedido(ped, 'confirmado');
  select reservado into despues from public.stock where variante_id = v;
  perform pg_temp.ok('Confirmar reserva 6 unidades', despues - antes = 6, antes || ' -> ' || despues);
  begin
    perform public.aplicar_descuento(ped, (select subtotal * 0.5 from public.pedidos where id = ped));
    perform pg_temp.ok('Descuento que rompe margen bloqueado para vendedora', false);
  exception when insufficient_privilege then perform pg_temp.ok('Descuento que rompe margen bloqueado para vendedora', true);
  end;
  perform public.aplicar_descuento(ped, 5, 15);
  perform pg_temp.ok('Descuento pequeño + envío permitido',
    (select descuento = 5 and costo_envio = 15 from public.pedidos where id = ped));
  perform public.registrar_pago(ped, (select total from public.pedidos where id = ped), 'yape', 'OP-123');
  perform pg_temp.ok('Pago completo pasa a pagado', (select estado = 'pagado' from public.pedidos where id = ped));
end $$;
do $$ begin
  perform public.registrar_movimiento((select id from public.variantes limit 1), 'entrada', 10, 'x');
  perform pg_temp.ok('Vendedora no mueve inventario', false);
exception when insufficient_privilege then perform pg_temp.ok('Vendedora no mueve inventario', true);
end $$;
-- Pedido por WhatsApp para la empresa B
do $$
declare ped uuid;
begin
  ped := public.crear_pedido(
    jsonb_build_array(jsonb_build_object('variante_id', (select id from public.variantes where sku = 'DEMO-06-P2-BLA'), 'cantidad', 12)),
    null, 'Pidió por WhatsApp', 'whatsapp',
    (select id from public.empresas where numero_documento = '44556677'));
  perform pg_temp.ok('Vendedora registra pedido de WhatsApp', (select canal = 'whatsapp' from public.pedidos where id = ped));
  perform set_config('test.pedido_b', ped::text, false);
end $$;
reset role;

-- ---------- Almacén: despacho ----------
select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
do $$
declare ped uuid := current_setting('test.pedido')::uuid; v uuid; f0 int; r0 int; f1 int; r1 int;
begin
  select variante_id into v from public.pedido_detalle where pedido_id = ped;
  select fisico, reservado into f0, r0 from public.stock where variante_id = v;
  perform public.cambiar_estado_pedido(ped, 'en_preparacion');
  perform public.registrar_despacho(ped, 'Shalom', 'G-0001', 25);
  select fisico, reservado into f1, r1 from public.stock where variante_id = v;
  perform pg_temp.ok('Despacho descuenta físico y reserva', f0 - f1 = 6 and r0 - r1 = 6);
  perform pg_temp.ok('Movimientos registrados (reserva + despacho)',
    (select count(*) from public.movimientos_inventario where pedido_id = ped) = 2);
  begin
    perform public.registrar_movimiento(v, 'salida', f1 + 1, 'Merma');
    perform pg_temp.ok('Almacén no puede dejar stock negativo', false);
  exception when check_violation then perform pg_temp.ok('Almacén no puede dejar stock negativo', true);
  end;
  begin
    perform public.registrar_movimiento(v, 'salida', f1 + 1, 'Merma', null, true);
    perform pg_temp.ok('Almacén no puede autorizar negativo', false);
  exception when insufficient_privilege then perform pg_temp.ok('Almacén no puede autorizar negativo', true);
  end;
  perform public.registrar_movimiento(v, 'entrada', 50, 'Ingreso de producción');
  perform pg_temp.ok('Entrada de stock registrada', (select fisico from public.stock where variante_id = v) = f1 + 50);
end $$;
do $$ begin
  perform public.cambiar_estado_pedido(current_setting('test.pedido_b')::uuid, 'confirmado');
  perform pg_temp.ok('Almacén no confirma pedidos', false);
exception when insufficient_privilege then perform pg_temp.ok('Almacén no confirma pedidos', true);
end $$;
reset role;

-- ---------- Gerente ----------
select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
select pg_temp.ok('Gerente ve costos', (select count(*) from public.variante_costos) > 0);
select pg_temp.ok('Gerente ve margen en dashboard', (select public.dashboard_resumen()->>'margen_bruto') is not null,
  (select public.dashboard_resumen()->>'margen_bruto_pct'));
do $$
declare v uuid := (select id from public.variantes where sku = 'DEMO-01-P2-GRI');
begin
  update public.escalas_precio set precio = 1 where variante_id = v and cantidad_min = 12
    and lista_id = (select id from public.listas_precio where codigo = 'general');
  perform pg_temp.ok('Gerente puede aprobar precio bajo margen', true);
end $$;
select pg_temp.ok('Auditoría registró el cambio de precio',
  exists (select 1 from public.auditoria where tabla = 'escalas_precio' and accion = 'UPDATE'
          and usuario_id = '00000000-0000-0000-0000-0000000000a3'));
reset role;

-- Admin no gerente no puede bajar precio bajo margen
update public.perfiles set rol = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
do $$ begin
  update public.escalas_precio set precio = 1 where variante_id = (select id from public.variantes where sku = 'DEMO-03-P2-BEI')
    and cantidad_min = 6;
  perform pg_temp.ok('Admin no puede poner precio bajo margen', false);
exception when insufficient_privilege then perform pg_temp.ok('Admin no puede poner precio bajo margen', true);
end $$;
do $$ begin
  update public.perfiles set rol = 'gerente' where id = auth.uid();
  perform pg_temp.ok('Admin no puede subirse a gerente', false);
exception when insufficient_privilege then perform pg_temp.ok('Admin no puede subirse a gerente', true);
end $$;
do $$ begin
  update public.perfiles set rol = 'vendedor' where id = '00000000-0000-0000-0000-0000000000a3';
  perform pg_temp.ok('Admin no puede quitar el rol a gerencia', false);
exception when insufficient_privilege then perform pg_temp.ok('Admin no puede quitar el rol a gerencia', true);
end $$;
update public.perfiles set rol = 'almacen' where id = '00000000-0000-0000-0000-00000000000b';
select pg_temp.ok('Admin sí puede asignar rol almacén', (select rol = 'almacen' from public.perfiles where id = '00000000-0000-0000-0000-00000000000b'));
update public.perfiles set rol = 'cliente' where id = '00000000-0000-0000-0000-00000000000b';
do $$
declare n_antes int; n_despues int;
begin
  select count(*) into n_antes from public.escalas_precio e join public.variantes v on v.id = e.variante_id where v.sku = 'DEMO-03-P2-BEI';
  begin
    perform public.guardar_escalas((select id from public.variantes where sku = 'DEMO-03-P2-BEI'), 'general', '[{"cantidad_min":1,"precio":1}]');
  exception when insufficient_privilege then null;
  end;
  select count(*) into n_despues from public.escalas_precio e join public.variantes v on v.id = e.variante_id where v.sku = 'DEMO-03-P2-BEI';
  perform pg_temp.ok('Si el nuevo precio rompe el margen se conservan las escalas anteriores', n_antes = n_despues and n_antes > 0, n_antes || ' → ' || n_despues);
end $$;
reset role;

-- ---------- Vencimiento ----------
do $$
declare ped uuid := current_setting('test.pedido_b')::uuid;
begin
  perform public.vencer_pedidos();  -- vence pedidos viejos de otras pruebas en la base local
  update public.pedidos set vence_en = now() - interval '1 hour' where id = ped;
  perform pg_temp.ok('vencer_pedidos vence 1 pendiente', public.vencer_pedidos() = 1);
  perform pg_temp.ok('El pedido vencido queda en estado vencido', (select estado = 'vencido' from public.pedidos where id = ped));
end $$;

-- ---------- Libro de reclamaciones ----------
select pg_temp.como(null);
insert into public.reclamaciones (tipo, nombre, tipo_documento, numero_documento, email, bien_tipo, descripcion_bien, detalle, pedido_consumidor)
values ('reclamo', 'Juan', 'DNI', '12345678', 'j@x.pe', 'producto', 'Cobertor', 'Llegó roto', 'Cambio');
select pg_temp.ok('Visitante registra reclamo pero no puede leerlos', (select count(*) from public.reclamaciones) = 0);
reset role;

-- ---------- Editor visual de páginas ----------
select pg_temp.como(null);
select pg_temp.ok('Visitante no lee borradores de páginas', (select count(*) from public.paginas) = 0);
reset role;
select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
do $$ begin
  perform public.publicar_pagina('inicio', '{"root":{"props":{}},"content":[]}');
  perform pg_temp.ok('Almacén no puede publicar la tienda', false);
exception when insufficient_privilege then perform pg_temp.ok('Almacén no puede publicar la tienda', true);
end $$;
update public.paginas set borrador = '{"content":[]}' where slug = 'inicio';
reset role;
select pg_temp.ok('Almacén no puede cambiar borradores', (select borrador is distinct from '{"content":[]}'::jsonb from public.paginas where slug = 'inicio'));
select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
select public.publicar_pagina('inicio', '{"root":{"props":{}},"content":[{"type":"Texto","props":{"id":"t1","titulo":"Hola"}}]}');
do $$ begin
  update public.paginas set publicado = '{"content":[]}' where slug = 'inicio';
  perform pg_temp.ok('Ni gerencia cambia lo publicado sin pasar por publicar_pagina', false);
exception when insufficient_privilege then perform pg_temp.ok('Ni gerencia cambia lo publicado sin pasar por publicar_pagina', true);
end $$;
reset role;
select pg_temp.como(null);
select pg_temp.ok('Visitante lee lo publicado', (select public.pagina_publicada('inicio') -> 'content' -> 0 -> 'props' ->> 'titulo') = 'Hola');
reset role;
select pg_temp.ok('Cada publicación queda en el historial', (select count(*) from public.paginas_versiones where datos::text like '%"Hola"%') = 1);

-- Resultado
\o
select case when ok then 'OK   ' else 'FALLA' end as r, prueba, coalesce(detalle, '') as detalle from resultados;
select count(*) filter (where ok) as pasaron, count(*) filter (where not ok) as fallaron from resultados;
rollback;
