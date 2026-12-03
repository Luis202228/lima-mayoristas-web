import type { Metadata } from "next";

export const metadata: Metadata = { title: "Envíos y formas de pago" };

export default function Envios() {
  return (
    <div className="contenedor max-w-3xl py-10">
      <h1 className="text-3xl font-bold">Envíos y formas de pago</h1>
      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-bold">Envíos</h2>
        <ul className="list-disc space-y-2 pl-5 text-tinta-suave">
          <li><b className="text-tinta">Lima Metropolitana:</b> delivery a tu tienda o domicilio.</li>
          <li><b className="text-tinta">Provincias:</b> despacho por la agencia de transporte que elijas. Te enviamos el número de guía.</li>
          <li>El costo de envío se confirma junto con tu pedido, según el destino y el volumen.</li>
        </ul>
      </section>
      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-bold">Formas de pago</h2>
        <ul className="list-disc space-y-2 pl-5 text-tinta-suave">
          <li>Transferencia bancaria</li>
          <li>Yape y Plin</li>
          <li>Efectivo en nuestro local</li>
        </ul>
        <p className="text-sm text-tinta-suave">Despachamos tu pedido cuando el pago está confirmado.</p>
      </section>
    </div>
  );
}
