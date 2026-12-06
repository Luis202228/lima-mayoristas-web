"use server";
import { revalidatePath } from "next/cache";
import type { Data } from "@puckeditor/core";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const PAGINAS: Record<string, string> = { inicio: "/" };

/** Copia limpia (solo datos JSON) de lo que se guarda. Precios y stock no se guardan: se leen en vivo. */
function limpiar(d: Data): Data {
  return JSON.parse(JSON.stringify(d));
}

export async function guardarBorrador(slug: string, datos: Data): Promise<{ ok?: string; error?: string }> {
  if (!(slug in PAGINAS)) return { error: "Página no válida" };
  const s = await crearClienteServidor();
  const { error, count } = await s.from("paginas")
    .update({ borrador: limpiar(datos), borrador_actualizado_en: new Date().toISOString() }, { count: "exact" })
    .eq("slug", slug);
  if (error) return { error: error.message };
  if (!count) return { error: "No tienes permiso para editar la tienda" };
  return { ok: new Date().toISOString() };
}

export async function publicarPagina(slug: string, datos: Data): Promise<{ ok?: string; error?: string }> {
  if (!(slug in PAGINAS)) return { error: "Página no válida" };
  const s = await crearClienteServidor();
  const { data, error } = await s.rpc("publicar_pagina", { p_slug: slug, p_datos: limpiar(datos) });
  if (error) return { error: error.message };
  revalidatePath(PAGINAS[slug]);
  return { ok: String(data) };
}

export async function cargarVersion(id: number): Promise<{ datos?: Data; error?: string }> {
  const s = await crearClienteServidor();
  const { data, error } = await s.from("paginas_versiones").select("datos").eq("id", id).maybeSingle();
  if (error || !data) return { error: error?.message ?? "Versión no encontrada" };
  return { datos: data.datos as Data };
}

export async function subirImagenPagina(f: FormData): Promise<{ url?: string; error?: string }> {
  const archivo = f.get("archivo");
  if (!(archivo instanceof File) || !archivo.size) return { error: "Elige una foto" };
  if (archivo.size > 5 * 1024 * 1024) return { error: "La foto pesa más de 5 MB" };
  if (!["image/jpeg", "image/png", "image/webp"].includes(archivo.type)) return { error: "Usa una foto JPG, PNG o WebP" };
  const ext = archivo.type === "image/png" ? "png" : archivo.type === "image/webp" ? "webp" : "jpg";
  const s = await crearClienteServidor();
  const ruta = `paginas/${crypto.randomUUID()}.${ext}`;
  const { error } = await s.storage.from("catalogo").upload(ruta, archivo, { contentType: archivo.type });
  if (error) return { error: error.message.includes("row-level") ? "No tienes permiso para subir fotos" : error.message };
  return { url: s.storage.from("catalogo").getPublicUrl(ruta).data.publicUrl };
}
