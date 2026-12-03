"use server";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export async function registrarReclamo(_: { ok?: string; error?: string } | null, form: FormData): Promise<{ ok?: string; error?: string }> {
  const d = (k: string) => String(form.get(k) ?? "").trim();
  const requeridos = ["tipo", "nombre", "tipo_documento", "numero_documento", "email", "bien_tipo", "descripcion_bien", "detalle", "pedido_consumidor"];
  if (requeridos.some((k) => !d(k))) return { error: "Completa todos los campos obligatorios." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("reclamaciones").insert({
    tipo: d("tipo"),
    nombre: d("nombre"),
    tipo_documento: d("tipo_documento"),
    numero_documento: d("numero_documento"),
    email: d("email"),
    telefono: d("telefono") || null,
    domicilio: d("domicilio") || null,
    menor_de_edad: form.get("menor_de_edad") === "on",
    apoderado: d("apoderado") || null,
    bien_tipo: d("bien_tipo"),
    monto_reclamado: d("monto") ? Number(d("monto")) : null,
    descripcion_bien: d("descripcion_bien"),
    detalle: d("detalle"),
    pedido_consumidor: d("pedido_consumidor"),
  });
  if (error) return { error: "No pudimos registrar tu reclamo. Inténtalo otra vez." };
  return { ok: "Registramos tu hoja de reclamación. Te responderemos al correo indicado en un plazo máximo de 15 días hábiles." };
}
