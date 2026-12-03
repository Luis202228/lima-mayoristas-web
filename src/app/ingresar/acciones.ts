"use server";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";

function destinoSeguro(v: FormDataEntryValue | null) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/cuenta";
}

type Estado = { error?: string; ok?: string } | null;

export async function ingresar(_: Estado, form: FormData): Promise<Estado> {
  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email") ?? "").trim(),
    password: String(form.get("password") ?? ""),
  });
  if (error) return { error: "Correo o contraseña incorrectos." };
  redirect(destinoSeguro(form.get("siguiente")));
}

export async function registrar(_: Estado, form: FormData): Promise<Estado> {
  const supabase = await crearClienteServidor();
  const dato = (k: string) => String(form.get(k) ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { error: "La contraseña debe tener al menos 8 caracteres." };

  const meta = {
    nombre: dato("nombre"),
    celular: dato("celular"),
    tipo_documento: dato("tipo_documento"),
    numero_documento: dato("numero_documento"),
    razon_social: dato("razon_social"),
    nombre_comercial: dato("nombre_comercial"),
    departamento: dato("departamento"),
    provincia: dato("provincia"),
    distrito: dato("distrito"),
    direccion: dato("direccion"),
  };
  const { data, error } = await supabase.auth.signUp({ email: dato("email"), password, options: { data: meta } });
  if (error) {
    return { error: error.message.includes("already") ? "Ese correo ya tiene una cuenta. Ingresa con tu contraseña." : "No pudimos crear tu cuenta. Revisa los datos." };
  }
  if (!data.session) {
    return { ok: "Te enviamos un correo para confirmar tu cuenta. Ábrelo y luego ingresa." };
  }

  const { error: e2 } = await supabase.rpc("completar_registro", {
    p_nombre: meta.nombre,
    p_celular: meta.celular,
    p_tipo_documento: meta.tipo_documento,
    p_numero_documento: meta.numero_documento,
    p_razon_social: meta.razon_social,
    p_nombre_comercial: meta.nombre_comercial || null,
    p_direccion: meta.direccion || null,
    p_distrito: meta.distrito || null,
    p_provincia: meta.provincia || null,
    p_departamento: meta.departamento || "Lima",
  });
  const siguiente = destinoSeguro(form.get("siguiente"));
  if (e2) redirect(`/cuenta/completar?siguiente=${encodeURIComponent(siguiente)}&error=${encodeURIComponent(e2.message)}`);
  redirect(siguiente);
}

export async function salir() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/");
}
