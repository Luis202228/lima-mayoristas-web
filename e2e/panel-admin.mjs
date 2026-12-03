// Prueba del panel interno (requiere Supabase local + next dev).
// Crea usuarios de prueba locales con la clave secreta local y les asigna rol por SQL.
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3000";
const API = process.env.SUPABASE_API ?? "http://127.0.0.1:54321";
const SECRETO = process.env.SUPABASE_SECRET_KEY; // clave secreta de `supabase status` (solo local)
const DB = process.env.DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const OUT = process.env.OUT ?? ".";
const CLAVE_PRUEBA = "panel-prueba-123"; // solo para la base local

async function crearUsuario(email, rol, nombre) {
  const r = await fetch(`${API}/auth/v1/admin/users`, {
    method: "POST",
    headers: { apikey: SECRETO, Authorization: `Bearer ${SECRETO}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: CLAVE_PRUEBA, email_confirm: true, user_metadata: { nombre } }),
  });
  const j = await r.json();
  if (!j.id) throw new Error("No se creó el usuario: " + JSON.stringify(j));
  execSync(`psql "${DB}" -qc "update public.perfiles set rol='${rol}', nombre='${nombre}' where id='${j.id}'"`);
  return email;
}

const t = Date.now();
// Repone stock de las variantes usadas para que la prueba se pueda repetir
execSync(`psql "${DB}" -qc "select public._mover_stock(v.id, (select id from public.almacenes where principal), 'entrada', 30, 0, 'Reposición prueba e2e') from public.variantes v where v.sku in ('DEMO-03-P2-BEI','DEMO-06-P2-BLA')"`);
const gerente = await crearUsuario(`gerente${t}@prueba.pe`, "gerente", "Luis Gerente");
const almacen = await crearUsuario(`almacen${t}@prueba.pe`, "almacen", "Pedro Almacén");

const b = await chromium.launch();
const errores = [];
const paso = (x) => console.log("✓", x);

async function sesion(email) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errores.push(e.message));
  p.on("console", (m) => m.type() === "error" && !/caret-color|hydrat/i.test(m.text()) && errores.push(m.text()));
  await p.goto(BASE + "/ingresar?siguiente=/admin");
  await p.fill("#email", email);
  await p.fill("#password", CLAVE_PRUEBA);
  await p.getByRole("button", { name: "Ingresar" }).click();
  await p.waitForURL(/\/admin$/);
  await p.getByText("Ventas del periodo").waitFor();
  return p;
}
const esperarOk = async (p, texto) => {
  try { await p.getByRole("status").filter({ hasText: texto }).first().waitFor({ timeout: 10000 }); }
  catch (e) { await p.screenshot({ path: `${OUT}/fallo.png`, fullPage: true }); const al = await p.getByRole("alert").allInnerTexts(); throw new Error(`No apareció "${texto}". Alertas: ${al.join(" | ")}`); }
};
const esperarError = (p, re) => p.getByRole("alert").filter({ hasText: re }).first().waitFor({ timeout: 10000 });

// ---------- Gerente ----------
const g = await sesion(gerente);
await g.getByText("Ventas del periodo").waitFor();
await g.getByText("Margen bruto").waitFor();
await g.screenshot({ path: `${OUT}/panel-resumen.png`, fullPage: true });
paso("Resumen carga con margen (gerencia)");

// Pedido por WhatsApp creado por el personal
await g.goto(BASE + "/admin/pedidos/nuevo");
await g.fill('input[name="numero_documento"]', "4" + String(t).slice(-7));
await g.fill('input[name="razon_social"]', "Bodega Doña Carmen");
await g.getByRole("button", { name: "Crear cliente" }).click();
await esperarOk(g, "creado");
await g.reload();
const valorEmpresa = await g.locator('select[name="empresa"] option', { hasText: "Bodega Doña Carmen" }).first().getAttribute("value");
await g.selectOption('select[name="empresa"]', valorEmpresa);
await g.fill('textarea[name="lineas"]', "DEMO-03-P2-BEI 6\ndemo-06-p2-bla 12");
await g.fill('input[name="direccion"]', "Av. Grau 123");
await g.getByRole("button", { name: "Crear pedido" }).click();
await g.waitForURL(/\/admin\/pedidos\/[0-9a-f-]{36}$/);
const urlPedido = g.url();
await g.getByText("Pendiente de confirmación").first().waitFor();
paso("Pedido por WhatsApp creado con precios del servidor");

// Confirmar (reserva stock), pagar, preparar, despachar
await g.getByLabel("Confirmado").check();
await g.getByRole("button", { name: "Aplicar" }).click();
await esperarOk(g, "Estado actualizado");
await g.reload();
await g.getByText("Margen bruto del pedido").waitFor();
paso("Pedido confirmado; gerencia ve margen del pedido");
await g.fill('input[name="descuento"]', "5");
await g.getByRole("button", { name: "Guardar montos" }).click();
await esperarOk(g, "Montos actualizados");
await g.reload();
paso("Descuento aplicado en pedido confirmado");
await g.getByRole("button", { name: "Registrar pago" }).click();
// Con el saldo en cero el formulario de pago desaparece
await g.getByRole("button", { name: "Registrar pago" }).waitFor({ state: "detached", timeout: 10000 });
await g.getByText("Pagado", { exact: true }).first().waitFor();
paso("Pago completo pasa el pedido a Pagado");

await g.screenshot({ path: `${OUT}/panel-pedido.png`, fullPage: true });

// Producto: precio por debajo del margen — gerencia puede guardar
await g.goto(BASE + "/admin/productos");
await g.getByRole("link", { name: "Cobertor acolchado reversible" }).click();
await g.waitForURL(/\/admin\/productos\/[0-9a-f-]{36}$/);
await g.screenshot({ path: `${OUT}/panel-producto.png`, fullPage: true });
const nueva = g.locator("form").filter({ hasText: "Agregar variante" });
await nueva.locator('input[name="sku"]').fill(`PRUEBA-${t}`);
await nueva.locator('input[name="medida"]').fill("King");
await nueva.locator('input[name="color"]').fill("Gris");
await nueva.locator('input[name="escalas"]').fill("1:120, 6:110, 12:100");
await nueva.locator('input[name="costo"]').fill("60");
await nueva.getByRole("button", { name: "Agregar variante" }).click();
await esperarOk(g, "Variante guardada");
await g.reload();
await g.getByText(`PRUEBA-${t}`).waitFor();
paso("Variante nueva con escalas y costo");

// Inventario: entrada de stock
await g.goto(BASE + "/admin/inventario");
await g.fill('input[name="sku"]', `PRUEBA-${t}`);
await g.fill('input[name="cantidad"]', "40");
await g.fill('input[name="motivo"]', "Ingreso de prueba");
await g.getByRole("button", { name: "Registrar movimiento" }).click();
await esperarOk(g, "Movimiento registrado");
await g.reload();
await g.getByText("Ingreso de prueba").first().waitFor();
await g.screenshot({ path: `${OUT}/panel-inventario.png`, fullPage: true });
paso("Entrada de stock registrada y en el historial");

// Salida mayor al stock: bloqueada aunque sea gerencia si no marca la autorización
await g.fill('input[name="sku"]', `PRUEBA-${t}`);
await g.selectOption('select[name="tipo"]', "salida");
await g.fill('input[name="cantidad"]', "999");
await g.fill('input[name="motivo"]', "Prueba negativo");
await g.getByRole("button", { name: "Registrar movimiento" }).click();
await esperarError(g, /negativ|insuficiente|stock/i);
paso("Stock negativo bloqueado sin autorización");

await g.goto(BASE + "/admin/clientes");
await g.getByText("Bodega Doña Carmen").first().waitFor();
await g.getByText("Usuarios y roles").waitFor();
paso("Clientes y usuarios cargan");
await g.goto(BASE + "/admin/configuracion");
await g.getByText("Reglas del negocio").waitFor();
paso("Configuración carga");

// ---------- Almacén: permisos limitados ----------
const a = await sesion(almacen);
const textoResumen = await a.locator("main").innerText();
if (/Margen bruto/.test(textoResumen)) throw new Error("Almacén ve el margen");
if (await a.getByRole("link", { name: "Configuración" }).count()) throw new Error("Almacén ve Configuración en el menú");
paso("Almacén no ve margen ni configuración");
await a.goto(BASE + "/admin/configuracion");
await a.waitForURL(/sin-permiso/);
paso("Almacén redirigido al entrar a configuración");
await a.goto(urlPedido);
if (await a.getByRole("button", { name: "Registrar pago" }).count()) throw new Error("Almacén puede registrar pagos");
if (await a.getByText("Costo", { exact: true }).count()) throw new Error("Almacén ve costos");
await a.getByLabel("En preparación").check();
await a.getByRole("button", { name: "Aplicar" }).click();
await esperarOk(a, "Estado actualizado");
paso("Almacén pasa el pedido a En preparación, sin ver costos ni pagos");

await b.close();
if (errores.length) { console.log("Errores en consola:\n" + errores.join("\n")); process.exit(1); }
console.log("Panel OK");
