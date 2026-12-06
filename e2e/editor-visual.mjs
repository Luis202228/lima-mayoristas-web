// Prueba del editor visual: arrastrar un bloque, editar texto, reordenar y publicar.
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3000";
const API = process.env.SUPABASE_API ?? "http://127.0.0.1:54321";
const SECRETO = process.env.SUPABASE_SECRET_KEY;
const DB = process.env.DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const OUT = process.env.OUT ?? ".";
const CLAVE = "panel-prueba-123";
const paso = (x) => console.log("✓", x);

async function usuario(rol) {
  const email = `${rol}${Date.now()}@prueba.pe`;
  const r = await fetch(`${API}/auth/v1/admin/users`, {
    method: "POST", headers: { apikey: SECRETO, Authorization: `Bearer ${SECRETO}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: CLAVE, email_confirm: true, user_metadata: { nombre: "Prueba " + rol } }),
  });
  const j = await r.json();
  execSync(`psql "${DB}" -qc "update public.perfiles set rol='${rol}' where id='${j.id}'"`);
  return email;
}
async function entrar(b, email) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(BASE + "/ingresar?siguiente=/admin");
  await p.fill("#email", email); await p.fill("#password", CLAVE);
  await p.getByRole("button", { name: "Ingresar" }).click();
  await p.waitForURL(/\/admin$/);
  await p.getByText("Ventas del periodo").waitFor();
  return p;
}
async function arrastrar(p, desde, hasta, dy = 0) {
  const a = await desde.boundingBox(); const z = await hasta.boundingBox();
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await p.mouse.down();
  await p.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2 + 10, { steps: 5 });
  await p.mouse.move(z.x + z.width / 2, z.y + dy, { steps: 25 });
  await p.waitForTimeout(300);
  await p.mouse.up();
  await p.waitForTimeout(800);
}

// Estado inicial: sin publicar
execSync(`psql "${DB}" -qc "update public.paginas set borrador=null, publicado=null where slug='inicio'; delete from public.paginas_versiones"`);

const b = await chromium.launch();
const g = await entrar(b, await usuario("gerente"));
await g.getByRole("link", { name: "Editar tienda" }).click();
await g.waitForURL(/\/admin\/editor/);
const lienzo = g.frameLocator("iframe#preview-frame");
await lienzo.getByText("Ropa de cama al por mayor").first().waitFor({ timeout: 30000 });
await g.screenshot({ path: `${OUT}/editor-1-abierto.png` });
paso("Editor abre con la página actual");

// 1) Arrastrar un bloque nuevo "Título y texto" debajo de la portada
const bloque = g.getByText("Título y texto", { exact: true }).first();
const frame = g.locator("iframe#preview-frame");
const fb = await frame.boundingBox();
const portadaBox = await lienzo.locator("section").first().boundingBox();
const a = await bloque.boundingBox();
await g.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await g.mouse.down();
await g.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 12, { steps: 5 });
const objetivoY = fb.y + portadaBox.y + portadaBox.height * 0.85;
await g.mouse.move(fb.x + fb.width / 2, objetivoY, { steps: 30 });
await g.waitForTimeout(400); await g.mouse.up(); await g.waitForTimeout(1000);
await lienzo.getByText("Nuevo título").first().waitFor({ timeout: 10000 });
paso("Bloque nuevo arrastrado al lienzo");

// 2) Editar su texto en el panel derecho
await lienzo.getByText("Nuevo título").first().click();
const campoTitulo = g.locator('input[name="titulo"]:visible').first();
await campoTitulo.fill("Temporada de invierno 2027");
await g.locator('textarea[name="texto"]:visible').first().fill("Llegaron los cobertores de piel con carnero. Stock limitado.");
await lienzo.getByText("Temporada de invierno 2027").waitFor();
paso("Texto editado y visible en vivo");

// 3) Guardado automático del borrador
await g.getByText("Borrador guardado").waitFor({ timeout: 15000 });
const borrador = execSync(`psql "${DB}" -Atc "select borrador::text like '%Temporada de invierno 2027%', publicado is null from public.paginas where slug='inicio'"`).toString().trim();
if (borrador !== "t|t") throw new Error("Borrador no guardado o publicado antes de tiempo: " + borrador);
const home0 = await (await fetch(BASE + "/")).text();
if (home0.includes("Temporada de invierno 2027")) throw new Error("La tienda muestra el borrador sin publicar");
paso("Borrador guardado solo; la tienda aún no cambia");

// 4) Publicar
await g.screenshot({ path: `${OUT}/editor-2-editado.png` });
await g.getByRole("button", { name: "Publicar" }).first().click();
await g.getByText(/ya lo ven tus clientes/).waitFor({ timeout: 15000 });
const home1 = await (await fetch(BASE + "/")).text();
if (!home1.includes("Temporada de invierno 2027")) throw new Error("La tienda no muestra lo publicado");
paso("Publicado: la tienda muestra el bloque nuevo");

// 5) Historial y volver al diseño original
await g.reload();
await lienzo.getByText("Temporada de invierno 2027").first().waitFor({ timeout: 30000 });
await g.getByRole("button", { name: "Versiones anteriores" }).click();
await g.getByRole("button", { name: "Diseño original" }).click();
await lienzo.getByText("Ropa de cama al por mayor").first().waitFor({ timeout: 20000 });
if (await lienzo.getByText("Temporada de invierno 2027").count()) throw new Error("No volvió al diseño original");
paso("Versiones anteriores: vuelve al diseño original en el editor");
await g.getByRole("button", { name: "Publicar" }).first().click();
await g.getByText(/ya lo ven tus clientes/).waitFor({ timeout: 15000 });

// 6) Un vendedor no puede publicar (base de datos)
const v = await entrar(b, await usuario("vendedor"));
await v.goto(BASE + "/admin/editor");
await v.waitForURL(/sin-permiso/);
paso("Vendedor no entra al editor");
const n = execSync(`psql "${DB}" -Atc "select count(*) from public.paginas_versiones"`).toString().trim();
console.log("Versiones guardadas:", n);
await b.close();
console.log("Editor OK");
