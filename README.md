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

Pruebas: `psql "$DB_URL" -f supabase/tests/01_reglas_negocio.sql` y `node e2e/flujo-compra.mjs`.

## Variables de entorno

Ver `.env.example`. En Hostinger se cargan en el panel del sitio Node.js.
