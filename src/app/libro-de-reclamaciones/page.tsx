import type { Metadata } from "next";
import { sitio } from "@/lib/sitio";
import { FormReclamo } from "./form";

export const metadata: Metadata = { title: "Libro de Reclamaciones" };

export default function LibroReclamaciones() {
  return (
    <div className="contenedor max-w-3xl py-10">
      <h1 className="text-3xl font-bold">Libro de Reclamaciones</h1>
      <p className="mt-2 text-sm text-tinta-suave">
        Conforme al Código de Protección y Defensa del Consumidor.
        {sitio.razonSocial && <> {sitio.razonSocial}</>}
        {sitio.ruc && <> · RUC {sitio.ruc}</>}
        {" · "}{sitio.direccion}
      </p>
      <FormReclamo />
      <p className="mt-6 text-xs text-tinta-suave">
        <b>Reclamo:</b> disconformidad relacionada a los productos o servicios. <b>Queja:</b> disconformidad no relacionada a los productos o servicios, o malestar respecto a la atención.
      </p>
    </div>
  );
}
