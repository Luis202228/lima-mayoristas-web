"use client";
import { useActionState } from "react";
import { completarRegistro } from "./acciones";

export function FormCompletar({ meta, siguiente, errorInicial }: { meta: Record<string, string>; siguiente: string; errorInicial?: string }) {
  const [estado, accion, enviando] = useActionState(completarRegistro, errorInicial ? { error: errorInicial } : null);
  const campo = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="etiqueta" htmlFor={name}>{label}</label>
      <input id={name} name={name} defaultValue={meta[name] ?? ""} className="campo" {...props} />
    </div>
  );
  return (
    <form action={accion} className="mt-6 grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="siguiente" value={siguiente} />
      {campo("nombre", "Nombre y apellido", { required: true })}
      {campo("celular", "Celular (WhatsApp)", { required: true, inputMode: "tel" })}
      <div>
        <label className="etiqueta" htmlFor="tipo_documento">Documento</label>
        <select id="tipo_documento" name="tipo_documento" defaultValue={meta.tipo_documento || "RUC"} className="campo">
          <option value="RUC">RUC</option><option value="DNI">DNI</option><option value="CE">Carné de extranjería</option>
        </select>
      </div>
      {campo("numero_documento", "Número de documento", { required: true, inputMode: "numeric" })}
      {campo("razon_social", "Razón social o nombre completo", { required: true })}
      {campo("nombre_comercial", "Nombre de tu tienda (opcional)")}
      {campo("departamento", "Departamento", { required: true })}
      {campo("provincia", "Provincia")}
      {campo("distrito", "Distrito")}
      {campo("direccion", "Dirección")}
      {estado?.error && <p className="rounded-md bg-alerta/10 p-3 text-sm text-alerta sm:col-span-2" role="alert">{estado.error}</p>}
      <div className="sm:col-span-2"><button disabled={enviando} className="btn-primario">{enviando ? "Guardando…" : "Guardar y continuar"}</button></div>
    </form>
  );
}
