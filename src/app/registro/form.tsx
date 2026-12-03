"use client";
import { useActionState, useState } from "react";
import { registrar } from "../ingresar/acciones";

export function FormRegistro({ siguiente }: { siguiente: string }) {
  const [estado, accion, enviando] = useActionState(registrar, null);
  const [tipo, setTipo] = useState("RUC");
  return (
    <form action={accion} className="mt-6 space-y-6">
      <input type="hidden" name="siguiente" value={siguiente} />
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-bold uppercase tracking-wide text-tinta-suave">Tus datos</legend>
        <div><label className="etiqueta" htmlFor="nombre">Nombre y apellido</label><input id="nombre" name="nombre" required className="campo" autoComplete="name" /></div>
        <div><label className="etiqueta" htmlFor="celular">Celular (WhatsApp)</label><input id="celular" name="celular" required inputMode="tel" pattern="[0-9 +]{9,15}" className="campo" autoComplete="tel" /></div>
        <div><label className="etiqueta" htmlFor="email">Correo</label><input id="email" name="email" type="email" required className="campo" autoComplete="email" /></div>
        <div><label className="etiqueta" htmlFor="password">Contraseña (mínimo 8)</label><input id="password" name="password" type="password" minLength={8} required className="campo" autoComplete="new-password" /></div>
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-bold uppercase tracking-wide text-tinta-suave">Tu negocio</legend>
        <div>
          <label className="etiqueta" htmlFor="tipo_documento">Documento</label>
          <select id="tipo_documento" name="tipo_documento" className="campo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="RUC">RUC</option>
            <option value="DNI">DNI</option>
            <option value="CE">Carné de extranjería</option>
          </select>
        </div>
        <div>
          <label className="etiqueta" htmlFor="numero_documento">Número</label>
          <input id="numero_documento" name="numero_documento" required inputMode="numeric" pattern={tipo === "RUC" ? "[0-9]{11}" : tipo === "DNI" ? "[0-9]{8}" : "[0-9A-Za-z]{6,12}"} className="campo" />
        </div>
        <div><label className="etiqueta" htmlFor="razon_social">{tipo === "RUC" ? "Razón social" : "Nombre completo"}</label><input id="razon_social" name="razon_social" required className="campo" /></div>
        <div><label className="etiqueta" htmlFor="nombre_comercial">Nombre de tu tienda (opcional)</label><input id="nombre_comercial" name="nombre_comercial" className="campo" /></div>
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-2 text-sm font-bold uppercase tracking-wide text-tinta-suave">Dirección de entrega</legend>
        <div><label className="etiqueta" htmlFor="departamento">Departamento</label><input id="departamento" name="departamento" defaultValue="Lima" required className="campo" /></div>
        <div><label className="etiqueta" htmlFor="provincia">Provincia</label><input id="provincia" name="provincia" className="campo" /></div>
        <div><label className="etiqueta" htmlFor="distrito">Distrito</label><input id="distrito" name="distrito" className="campo" /></div>
        <div className="sm:col-span-3"><label className="etiqueta" htmlFor="direccion">Dirección</label><input id="direccion" name="direccion" className="campo" autoComplete="street-address" /></div>
      </fieldset>
      {estado?.error && <p className="rounded-md bg-alerta/10 p-3 text-sm text-alerta" role="alert">{estado.error}</p>}
      {estado?.ok && <p className="rounded-md bg-marca/10 p-3 text-sm text-marca-osc" role="status">{estado.ok}</p>}
      <button disabled={enviando} className="btn-primario w-full sm:w-auto">{enviando ? "Creando tu cuenta…" : "Crear mi cuenta"}</button>
    </form>
  );
}
