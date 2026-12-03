import type { Metadata } from "next";
import { enlaceWhatsApp, sitio } from "@/lib/sitio";
import { IconoWhatsApp } from "@/components/iconos";

export const metadata: Metadata = { title: "Contacto" };

export default function Contacto() {
  const datos = [
    ["WhatsApp", sitio.telefonoVisible],
    ["Correo", sitio.email],
    ["Dirección", sitio.direccion],
    ["Horario", sitio.horario],
  ].filter(([, v]) => v);
  return (
    <div className="contenedor grid max-w-5xl gap-10 py-10 md:grid-cols-2">
      <div>
        <h1 className="text-3xl font-bold">Contáctanos</h1>
        <p className="mt-3 text-tinta-suave">Escríbenos y te atendemos de inmediato. Enviamos a todo el Perú.</p>
        <a href={enlaceWhatsApp("Hola Lima Mayoristas, quiero hacer un pedido.")} target="_blank" rel="noopener" className="btn-whatsapp mt-6"><IconoWhatsApp /> Escribir por WhatsApp</a>
      </div>
      <dl className="divide-y divide-borde rounded-lg border border-borde">
        {datos.map(([k, v]) => (
          <div key={k} className="p-4">
            <dt className="text-xs font-semibold uppercase tracking-wide text-tinta-suave">{k}</dt>
            <dd className="mt-1 font-medium">{k === "Correo" ? <a href={`mailto:${v}`} className="underline">{v}</a> : v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
