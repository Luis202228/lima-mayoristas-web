# Lima Mayoristas · Plataforma comercial B2B

Tienda mayorista de ropa de cama con catálogo de variantes y SKU, precios escalonados, registro de clientes,
carrito, pedidos, inventario con trazabilidad y panel interno.

- **Web:** Next.js 16 (App Router) + TypeScript + Tailwind CSS 4
- **Datos, usuarios y fotos:** Supabase (PostgreSQL con seguridad por fila)
- **Publicación:** Hostinger, "Node.js web apps", conectado a este repositorio

## Estructura

| Carpeta | Qué contiene |
| --- | --- |
| `src/app` | Páginas: tienda, carrito, cuenta del cliente, panel interno (`/admin`) |
| `src/lib` | Acceso a datos, formato, configuración del sitio |
| `supabase/migrations` | Esquema de la base de datos, reglas de negocio y permisos |
| `supabase/seed.sql` | Datos de demostración (`es_demo = true`), se borran con `select public.borrar_datos_demo();` |
| `supabase/tests` | Pruebas de reglas de negocio y permisos |
| `e2e` | Prueba de punta a punta del flujo de compra |

## Reglas que viven en la base de datos

- El precio de cada línea lo calcula `cotizar()` según la escala y la lista del cliente.
- Los pedidos solo se crean con `crear_pedido()` y cambian de estado con `cambiar_estado_pedido()`:
  confirmar reserva stock, despachar lo descuenta, cancelar lo libera; cada movimiento queda en `movimientos_inventario`.
- El stock no puede quedar negativo salvo autorización de gerencia.
- Ningún precio ni descuento puede romper el margen mínimo sin rol de gerente.
- Costos y márgenes solo los ven administración y gerencia (tablas `variante_costos` y `pedido_costos`).

## Desarrollo local

```bash
npm install
npx supabase start          # base de datos local con migraciones y datos demo
cp .env.example .env.local  # y usa las claves que imprime supabase start
npm run dev
```

Pruebas:

- Reglas de negocio: `psql "$DB_URL" -f supabase/tests/01_reglas_negocio.sql`
- Compra en la tienda: `node e2e/flujo-compra.mjs`
- Editor visual: `SUPABASE_SECRET_KEY=... node e2e/editor-visual.mjs`
- Panel interno: `SUPABASE_SECRET_KEY=... node e2e/panel-admin.mjs` (crea usuarios de gerencia y almacén en la base local)

## Panel interno (`/admin`)

| Rol | Ve y puede |
|---|---|
| Gerente | Todo, incluido margen, costos, reglas del negocio, asignar roles de administración y aprobar precios bajo el margen mínimo |
| Admin | Productos, precios, costos, fotos, clientes, roles operativos |
| Vendedor | Pedidos (crear, confirmar, cobrar, descontar dentro del margen), clientes, consulta de productos y stock |
| Almacén | Inventario (entradas, salidas, ajustes con motivo), preparar y despachar pedidos |

Cada permiso se valida en la base de datos; ocultar botones es solo comodidad.
El primer gerente se asigna por SQL en Supabase: `update perfiles set rol = 'gerente' where id = '<id del usuario>';`

## Variables de entorno

Ver `.env.example`. En Hostinger se cargan en el panel del sitio Node.js.

## Editor visual (`/admin/editor`)

La página de inicio se arma con bloques que se arrastran (editor [Puck](https://puckeditor.com), MIT).
Los bloques están en `src/editor/config.tsx`. Cada cambio se guarda como borrador; los clientes solo ven
lo publicado (`publicar_pagina`, solo administración y gerencia) y cada publicación queda en `paginas_versiones`.
Precios y stock de los bloques de productos se leen en vivo, nunca se guardan en la página.
