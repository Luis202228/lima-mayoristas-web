"use server";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export async function completarRegistro(_: { error?: string } | null, form: FormData): Promise<{ error?: string } | null> {
  const supabase = await crearClienteServidor();
  const d = (k: string) => String(form.get(k) ?? "").trim();
  const { error } = await supabase.rpc("completar_registro", {
    p_nombre: d("nombre"),
    p_celular: d("celular"),
    p_tipo_documento: d("tipo_documento"),
    p_numero_documento: d("numero_documento"),
    p_razon_social: d("razon_social"),
    p_nombre_comercial: d("nombre_comercial") || null,
    p_direccion: d("direccion") || null,
    p_distrito: d("distrito") || null,
    p_provincia: d("provincia") || null,
    p_departamento: d("departamento") || "Lima",
  });
  if (error) return { error: error.message };
  const s = d("siguiente");
  redirect(s.startsWith("/") && !s.startsWith("//") ? s : "/cuenta");
}
