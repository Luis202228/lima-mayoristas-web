"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type Resultado = { ok?: string; error?: string } | null;

const n = (v: FormDataEntryValue | null) => (v === null || v === "" ? null : Number(v));
const t = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

function fin(error: { message: string } | null, ok: string, ruta?: string): Resultado {
  if (error) return { error: error.message };
  if (ruta) revalidatePath(ruta);
  return { ok };
}

// ---------- Pedidos ----------
export async function cambiarEstado(_: Resultado, f: FormData): Promise<Resultado> {
  const s = await crearClienteServidor();
  const id = t(f.get("pedido"));
  const { error } = await s.rpc("cambiar_estado_pedido", { p_pedido: id, p_estado: t(f.get("estado")), p_motivo: t(f.get("motivo")) || null });
  return fin(error, "Estado actualizado", `/admin/pedidos/${id}`);
}

export async function registrarPago(_: Resultado, f: FormData): Promise<Resultado> {
  const s = await crearClienteServidor();
  const id = t(f.get("pedido"));
  const { error } = await s.rpc("registrar_pago", { p_pedido: id, p_monto: n(f.get("monto")), p_metodo: t(f.get("metodo")), p_referencia: t(f.get("referencia")) || null });
  return fin(error, "Pago registrado", `/admin/pedidos/${id}`);
}

export async function registrarDespacho(_: Resultado, f: FormData): Promise<Resultado> {
  const s = await crearClienteServidor();
  const id = t(f.get("pedido"));
  const { error } = await s.rpc("registrar_despacho", { p_pedido: id, p_agencia: t(f.get("agencia")), p_numero_guia: t(f.get("guia")) || null, p_costo: n(f.get("costo")) });
  return fin(error, "Despacho registrado", `/admin/pedidos/${id}`);
}

export async function aplicarDescuento(_: Resultado, f: FormData): Promise<Resultado> {
  const s = await crearClienteServidor();
  const id = t(f.get("pedido"));
  const { error } = await s.rpc("aplicar_descuento", { p_pedido: id, p_monto: n(f.get("descuento")) ?? 0, p_costo_envio: n(f.get("envio")) });
  return fin(error, "Montos actualizados", `/admin/pedidos/${id}`);
}

/** Pedido recibido por WhatsApp, teléfono o tienda. Líneas: "SKU cantidad" una por renglón. */
export async function crearPedidoPersonal(_: Resultado, f: FormData): Promise<Resultado> {
  const s = await crearClienteServidor();
  const lineas = t(f.get("lineas")).split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const pares = lineas.map((l) => {
    const m = l.match(/^(\S+)\s+(\d+)$/);
    return m ? { sku: m[1].toUpperCase(), cantidad: Number(m[2]) } : null;
  });
  if (!pares.length || pares.some((p) => !p)) return { error: "Escribe una línea por producto: SKU y cantidad, por ejemplo: DEMO-01-P2-GRI 12" };
  const skus = pares.map((p) => p!.sku);
  const { data: vars } = await s.from("variantes").select("id, sku").in("sku", skus);
  const porSku = new Map((vars ?? []).map((v) => [v.sku, v.id]));
  const faltan = skus.filter((k) => !porSku.has(k));
  if (faltan.length) return { error: `No existen estos SKU: ${faltan.join(", ")}` };
  const { data, error } = await s.rpc("crear_pedido", {
    p_items: pares.map((p) => ({ variante_id: porSku.get(p!.sku), cantidad: p!.cantidad })),
    p_direccion: { direccion: t(f.get("direccion")), departamento: t(f.get("departamento")) || "Lima", agencia: t(f.get("agencia")) },
    p_notas: t(f.get("notas")),
    p_canal: t(f.get("canal")) || "whatsapp",
    p_empresa: t(f.get("empresa")),
  });
  if (error) return { error: error.message };
  redirect(`/admin/pedidos/${data}`);
}

// ---------- Inventario ----------
export async function moverStock(_: Resultado, f: FormData): Promise<Resultado> {
  const s = await crearClienteServidor();
  let variante = t(f.get("variante"));
  if (!variante && t(f.get("sku"))) {
    const { data } = await s.from("variantes").select("id").eq("sku", t(f.get("sku")).toUpperCase()).maybeSingle();
    if (!data) return { error: "No existe ese SKU" };
    variante = data.id;
  }
  if (!variante) return { error: "Indica el SKU" };
  const { error } = await s.rpc("registrar_movimiento", {
    p_variante: variante,
    p_tipo: t(f.get("tipo")),
    p_cantidad: Number(f.get("cantidad")),
    p_motivo: t(f.get("motivo")),
    p_autorizar_negativo: f.get("negativo") === "on",
  });
  return fin(error, "Movimiento registrado", "/admin/inventario");
}

export async function fijarMinimo(_: Resultado, f: FormData): Promise<Resultado> {
  const s = await crearClienteServidor();
  const { error } = await s.from("stock").update({ minimo_alerta: Number(f.get("minimo")) }).eq("variante_id", t(f.get("variante")));
  return fin(error, "Mínimo actualizado", "/admin/inventario");
}

// ---------- Productos ----------
function slugify(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export async function guardarProducto(_: Resultado, f: FormData): Promise<Resultado> {
  const s = await crearClienteServidor();
  const id = t(f.get("id"));
  const nombre = t(f.get("nombre"));
  if (!nombre) return { error: "El nombre es obligatorio" };
  const datos = {
    nombre,
    slug: t(f.get("slug")) || slugify(nombre),
    marca_id: t(f.get("marca_id")) || null,
    categoria_id: t(f.get("categoria_id")) || null,
    descripcion: t(f.get("descripcion")) || null,
    beneficios: t(f.get("beneficios")).split("\n").map((x) => x.trim()).filter(Boolean),
    composicion: t(f.get("composicion")) || null,
    cuidados: t(f.get("cuidados")) || null,
    contenido_paquete: t(f.get("contenido_paquete")) || null,
    tiempo_despacho: t(f.get("tiempo_despacho")) || null,
    es_nuevo: f.get("es_nuevo") === "on",
    destacado: f.get("destacado") === "on",
    estado: t(f.get("estado")) || "borrador",
  };
  if (id) {
    const { error } = await s.from("productos").update(datos).eq("id", id);
    return fin(error, "Producto guardado", `/admin/productos/${id}`);
  }
  const { data, error } = await s.from("productos").insert(datos).select("id").single();
  if (error) return { error: error.message.includes("duplicate") ? "Ya existe un producto con ese nombre o dirección web" : error.message };
  redirect(`/admin/productos/${data.id}`);
}

/** Escalas en texto: "1:79.90, 6:72, 12:67.70" (cantidad:precio) */
function leerEscalas(texto: string) {
  const partes = texto.split(/[,\n;]+/).map((x) => x.trim()).filter(Boolean);
  const escalas = partes.map((p) => {
    const m = p.match(/^(\d+)\s*[:=]\s*([\d.]+)$/);
    return m ? { cantidad_min: Number(m[1]), precio: Number(m[2]) } : null;
  });
  if (escalas.some((e) => !e || e.precio <= 0)) return null;
  return escalas as { cantidad_min: number; precio: number }[];
}

export async function guardarVariante(_: Resultado, f: FormData): Promise<Resultado> {
  const s = await crearClienteServidor();
  const producto = t(f.get("producto"));
  let id = t(f.get("id"));
  const atributos: Record<string, string> = {};
  for (const k of ["medida", "color", "diseno", "material", "gramaje"]) if (t(f.get(k))) atributos[k] = t(f.get(k));
  const sku = t(f.get("sku")).toUpperCase();
  if (!sku) return { error: "El SKU es obligatorio" };
  const datos = {
    producto_id: producto,
    sku,
    nombre: t(f.get("nombre")) || Object.values(atributos).join(" · ") || sku,
    atributos,
    minimo_compra: Number(f.get("minimo_compra") || 1),
    multiplo: Number(f.get("multiplo") || 1),
    preventa: f.get("preventa") === "on",
    activa: f.get("activa") === "on",
  };
  const listas: { codigo: string; escalas: { cantidad_min: number; precio: number }[] }[] = [];
  for (const [codigo, campo] of [["general", "escalas"], ["distribuidor", "escalas_dist"]] as const) {
    if (f.get(campo) === null) continue;
    const texto = t(f.get(campo));
    const escalas = texto ? leerEscalas(texto) : [];
    if (escalas === null) return { error: "Escalas inválidas. Usa el formato 1:79.90, 6:72, 12:67.70" };
    if (codigo === "general" && !escalas.some((e) => e.cantidad_min === 1)) return { error: "La lista general necesita un precio desde 1 unidad (1:precio)" };
    listas.push({ codigo, escalas });
  }

  // El costo va primero para que la regla de margen mínimo lo considere
  const costo = n(f.get("costo"));
  if (id) {
    const { error } = await s.from("variantes").update(datos).eq("id", id);
    if (error) return { error: error.message };
  } else {
    const { data, error } = await s.from("variantes").insert(datos).select("id").single();
    if (error) return { error: error.message.includes("duplicate") ? "Ese SKU ya existe" : error.message };
    id = data.id;
  }
  if (costo !== null) {
    const { error } = await s.from("variante_costos").upsert({ variante_id: id, costo_unitario: costo, updated_at: new Date().toISOString() });
    if (error) return { error: error.message };
  }
  for (const l of listas) {
    const { error } = await s.rpc("guardar_escalas", { p_variante: id, p_lista: l.codigo, p_escalas: l.escalas });
    if (error) return { error: `Precios (${l.codigo}): ${error.message}` };
  }
  return fin(null, "Variante guardada", `/admin/productos/${producto}`);
}

export async function subirImagen(_: Resultado, f: FormData): Promise<Resultado> {
  const s = await crearClienteServidor();
  const producto = t(f.get("producto"));
  const archivo = f.get("archivo");
  if (!(archivo instanceof File) || !archivo.size) return { error: "Elige una foto" };
  if (archivo.size > 5 * 1024 * 1024) return { error: "La foto pesa más de 5 MB" };
  const ext = (archivo.name.split(".").pop() || "jpg").toLowerCase();
  const ruta = `productos/${producto}/${crypto.randomUUID()}.${ext}`;
  const { error } = await s.storage.from("catalogo").upload(ruta, archivo, { contentType: archivo.type, upsert: false });
  if (error) return { error: error.message };
  const { data } = s.storage.from("catalogo").getPublicUrl(ruta);
  const { count } = await s.from("imagenes").select("id", { count: "exact", head: true }).eq("producto_id", producto);
  const { error: e2 } = await s.from("imagenes").insert({ producto_id: producto, variante_id: t(f.get("variante")) || null, url: data.publicUrl, alt: t(f.get("alt")) || null, orden: count ?? 0 });
  return fin(e2, "Foto agregada", `/admin/productos/${producto}`);
}

export async function borrarImagen(f: FormData) {
  const s = await crearClienteServidor();
  await s.from("imagenes").delete().eq("id", t(f.get("id")));
  revalidatePath(`/admin/productos/${t(f.get("producto"))}`);
}

// ---------- Clientes y usuarios ----------
export async function actualizarEmpresa(_: Resultado, f: FormData): Promise<Resultado> {
  const s = await crearClienteServidor();
  const { data: lista } = await s.from("listas_precio").select("id").eq("codigo", t(f.get("categoria")) === "distribuidor" ? "distribuidor" : "general").single();
  const { error } = await s.from("empresas").update({ categoria_comercial: t(f.get("categoria")), lista_precio_id: lista?.id ?? null }).eq("id", t(f.get("empresa")));
  return fin(error, "Cliente actualizado", "/admin/clientes");
}

export async function cambiarRol(_: Resultado, f: FormData): Promise<Resultado> {
  const s = await crearClienteServidor();
  const { error } = await s.from("perfiles").update({ rol: t(f.get("rol")), activo: f.get("activo") === "on" }).eq("id", t(f.get("perfil")));
  return fin(error, "Usuario actualizado", "/admin/clientes");
}

// ---------- Configuración ----------
export async function guardarConfiguracion(_: Resultado, f: FormData): Promise<Resultado> {
  const s = await crearClienteServidor();
  const { error } = await s.from("configuracion").update({
    margen_minimo_pct: Number(f.get("margen")),
    horas_vencimiento_pedido: Number(f.get("horas")),
    umbral_pocas_unidades: Number(f.get("umbral")),
    updated_at: new Date().toISOString(),
  }).eq("id", 1);
  return fin(error, "Configuración guardada", "/admin/configuracion");
}

export async function guardarCategoria(_: Resultado, f: FormData): Promise<Resultado> {
  const s = await crearClienteServidor();
  const nombre = t(f.get("nombre"));
  if (!nombre) return { error: "Escribe el nombre" };
  const tabla = t(f.get("tipo")) === "marca" ? "marcas" : "categorias";
  const { error } = await s.from(tabla).insert({ nombre, slug: slugify(nombre), orden: 99 });
  return fin(error, tabla === "marcas" ? "Marca creada" : "Categoría creada", "/admin/configuracion");
}

/** Cliente registrado por el personal (pedido llegado por WhatsApp, teléfono o tienda). */
export async function crearEmpresa(_: Resultado, f: FormData): Promise<Resultado> {
  const s = await crearClienteServidor();
  const tipo = t(f.get("tipo_documento")) || "DNI";
  const numero = t(f.get("numero_documento")).replace(/\D/g, "");
  if (tipo === "RUC" && !/^(10|15|17|20)\d{9}$/.test(numero)) return { error: "RUC inválido (11 dígitos)" };
  if (tipo === "DNI" && !/^\d{8}$/.test(numero)) return { error: "DNI inválido (8 dígitos)" };
  const razon = t(f.get("razon_social"));
  if (!razon) return { error: "Escribe el nombre o razón social" };
  const { data: lista } = await s.from("listas_precio").select("id").eq("codigo", "general").single();
  const { error } = await s.from("empresas").insert({
    tipo_documento: tipo, numero_documento: numero, razon_social: razon,
    telefono: t(f.get("telefono")) || null, lista_precio_id: lista?.id ?? null,
  });
  if (error) return { error: error.message.includes("duplicate") ? "Ese documento ya está registrado: búscalo en la lista" : error.message };
  revalidatePath("/admin/pedidos/nuevo");
  return { ok: `Cliente ${razon} creado. Ya puedes elegirlo.` };
}
