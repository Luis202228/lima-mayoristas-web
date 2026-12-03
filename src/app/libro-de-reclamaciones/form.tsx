"use client";
import { useActionState } from "react";
import { registrarReclamo } from "./acciones";

export function FormReclamo() {
  const [estado, accion, enviando] = useActionState(registrarReclamo, null);
  if (estado?.ok) return <p className="mt-6 rounded-md bg-marca/10 p-4 text-marca-osc" role="status">{estado.ok}</p>;
  return (
    <form action={accion} className="mt-6 grid gap-4 sm:grid-cols-2">
      <fieldset className="sm:col-span-2 grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-bold uppercase tracking-wide text-tinta-suave">1. Datos del consumidor</legend>
        <div className="sm:col-span-2"><label className="etiqueta" htmlFor="nombre">Nombre completo *</label><input id="nombre" name="nombre" required className="campo" /></div>
        <div><label className="etiqueta" htmlFor="tipo_documento">Documento *</label><select id="tipo_documento" name="tipo_documento" className="campo"><option>DNI</option><option>CE</option><option>RUC</option><option>Pasaporte</option></select></div>
        <div><label className="etiqueta" htmlFor="numero_documento">Número *</label><input id="numero_documento" name="numero_documento" required className="campo" /></div>
        <div><label className="etiqueta" htmlFor="email">Correo *</label><input id="email" name="email" type="email" required className="campo" /></div>
        <div><label className="etiqueta" htmlFor="telefono">Teléfono</label><input id="telefono" name="telefono" className="campo" /></div>
        <div className="sm:col-span-2"><label className="etiqueta" htmlFor="domicilio">Domicilio</label><input id="domicilio" name="domicilio" className="campo" /></div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="menor_de_edad" /> Soy menor de edad</label>
        <div className="sm:col-span-2"><label className="etiqueta" htmlFor="apoderado">Padre, madre o apoderado (si es menor de edad)</label><input id="apoderado" name="apoderado" className="campo" /></div>
      </fieldset>
      <fieldset className="sm:col-span-2 grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-bold uppercase tracking-wide text-tinta-suave">2. Bien contratado</legend>
        <div><label className="etiqueta" htmlFor="bien_tipo">Tipo *</label><select id="bien_tipo" name="bien_tipo" className="campo"><option value="producto">Producto</option><option value="servicio">Servicio</option></select></div>
        <div><label className="etiqueta" htmlFor="monto">Monto reclamado (S/)</label><input id="monto" name="monto" type="number" min="0" step="0.01" className="campo" /></div>
        <div className="sm:col-span-2"><label className="etiqueta" htmlFor="descripcion_bien">Descripción *</label><input id="descripcion_bien" name="descripcion_bien" required className="campo" /></div>
      </fieldset>
      <fieldset className="sm:col-span-2 grid gap-4">
        <legend className="mb-2 text-sm font-bold uppercase tracking-wide text-tinta-suave">3. Detalle</legend>
        <div><label className="etiqueta" htmlFor="tipo">Tipo *</label><select id="tipo" name="tipo" className="campo"><option value="reclamo">Reclamo</option><option value="queja">Queja</option></select></div>
        <div><label className="etiqueta" htmlFor="detalle">Detalle *</label><textarea id="detalle" name="detalle" required rows={4} className="campo" /></div>
        <div><label className="etiqueta" htmlFor="pedido_consumidor">Pedido del consumidor *</label><textarea id="pedido_consumidor" name="pedido_consumidor" required rows={3} className="campo" /></div>
      </fieldset>
      {estado?.error && <p className="rounded-md bg-alerta/10 p-3 text-sm text-alerta sm:col-span-2" role="alert">{estado.error}</p>}
      <div className="sm:col-span-2"><button disabled={enviando} className="btn-primario">{enviando ? "Enviando…" : "Enviar hoja de reclamación"}</button></div>
    </form>
  );
}
