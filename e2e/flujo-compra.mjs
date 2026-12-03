// Prueba de punta a punta del flujo de compra mayorista (requiere Supabase local + next dev)
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3000";
const OUT = process.env.OUT ?? ".";
const b = await chromium.launch();
const errores = [];
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
p.on("pageerror", (e) => errores.push(e.message));
p.on("console", (m) => m.type() === "error" && errores.push(m.text()));
const paso = (t) => console.log("✓", t);

await p.goto(BASE + "/");
await p.screenshot({ path: `${OUT}/01-inicio.png`, fullPage: true });
paso("Inicio carga");

await p.goto(BASE + "/catalogo?q=acolchado");
const n = await p.locator('a[href^="/producto/"]').count();
if (n < 1) throw new Error("La búsqueda no devolvió productos");
paso(`Buscador devuelve ${n} productos`);

await p.goto(BASE + "/producto/cobertor-piel-con-carnero-goldsun");
await p.getByRole("button", { name: "Queen" }).click();
await p.getByRole("button", { name: "Vino" }).click();
const sku = await p.locator("text=/SKU DEMO-01-QN-VIN/").count();
if (!sku) throw new Error("El SKU no cambió al elegir variante");
paso("Selector de variante cambia el SKU");
await p.fill("#cantidad", "7");
await p.screenshot({ path: `${OUT}/02-ficha.png`, fullPage: true });
await p.getByRole("button", { name: "Agregar al pedido" }).click();
await p.getByText("Agregado a tu pedido").waitFor();
paso("Agregado al carrito");

await p.goto(BASE + "/carrito");
await p.getByText(/precio desde 6 und/).waitFor({ timeout: 10000 });
paso("Carrito muestra precio de escala calculado por el servidor");
await p.screenshot({ path: `${OUT}/03-carrito.png`, fullPage: true });
await p.getByRole("button", { name: /Ingresar para enviar/ }).click();
await p.waitForURL(/ingresar/);
paso("Sin sesión pide ingresar");

const email = `cliente${Date.now()}@prueba.pe`;
await p.goto(BASE + "/registro?siguiente=/carrito");
await p.fill("#nombre", "Rosa Quispe");
await p.fill("#celular", "987654321");
await p.fill("#email", email);
await p.fill("#password", "clave-segura-123");
await p.fill("#numero_documento", "20" + String(Date.now()).slice(-9));
await p.fill("#razon_social", "Comercial Rosita SAC");
await p.fill("#nombre_comercial", "Tienda Rosita");
await p.fill("#departamento", "Junín");
await p.fill("#provincia", "Huancayo");
await p.fill("#distrito", "El Tambo");
await p.fill("#direccion", "Jr. Lima 456");
await p.getByRole("button", { name: "Crear mi cuenta" }).click();
await p.waitForURL(/\/carrito/, { timeout: 15000 });
paso("Registro crea cuenta y empresa y vuelve al carrito");

await p.getByRole("button", { name: "Enviar pedido" }).waitFor();
await p.locator('input[placeholder="Agencia de transporte (provincias)"]').fill("Shalom");
await p.getByRole("button", { name: "Enviar pedido" }).click();
await p.waitForURL(/\/cuenta\/pedidos\/.+nuevo=1/, { timeout: 15000 });
const titulo = await p.locator("h1").innerText();
paso(`Pedido creado: ${titulo}`);
await p.screenshot({ path: `${OUT}/04-pedido.png`, fullPage: true });

await p.getByRole("button", { name: "Repetir este pedido" }).click();
await p.waitForURL(/\/carrito/);
await p.getByText("DEMO-01-QN-VIN").waitFor();
paso("Repetir pedido carga el carrito");

await p.setViewportSize({ width: 390, height: 844 });
await p.goto(BASE + "/");
await p.screenshot({ path: `${OUT}/05-inicio-movil.png`, fullPage: true });

console.log("Errores de consola:", errores.length ? errores : "ninguno");
await b.close();
