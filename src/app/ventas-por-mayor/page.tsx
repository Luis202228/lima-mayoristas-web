import type { Metadata } from "next";
import Link from "next/link";
import { enlaceWhatsApp } from "@/lib/sitio";
import { IconoWhatsApp } from "@/components/iconos";

export const metadata: Metadata = { title: "Ventas por mayor", description: "Cómo comprar ropa de cama al por mayor en Lima Mayoristas: escalas de precio, mínimos y envíos." };

export default function VentasPorMayor() {
  return (
    <div className="contenedor max-w-4xl py-10">
      <p className="text-xs font-bold uppercase tracking-widest text-marca">Ventas por mayor</p>
      <h1 className="mt-2 text-3xl font-bold">Compra directo al fabricante</h1>
      <p className="mt-3 text-lg text-tinta-suave">Trabajamos con tiendas, distribuidores, mercados, hoteles y emprendedores de todo el Perú.</p>

      <section className="mt-10 grid gap-4 sm:grid-cols-3">
        {[
          ["Precio por unidad", "Para probar un producto o completar tu surtido."],
          ["Precio por mayor", "Desde pocas unidades por modelo. Cada ficha muestra desde cuántas."],
          ["Precio por volumen", "Mejor precio en cantidades grandes. Distribuidores con lista especial."],
        ].map(([t, d]) => (
          <div key={t} className="tarjeta p-5"><p className="font-semibold">{t}</p><p className="mt-1 text-sm text-tinta-suave">{d}</p></div>
        ))}
      </section>
      <p className="mt-4 text-sm text-tinta-suave">El precio se ajusta solo en tu carrito según la cantidad de cada producto.</p>

      <section className="mt-10">
        <h2 className="text-xl font-bold">¿Eres distribuidor?</h2>
        <p className="mt-2 text-tinta-suave">Si compras volúmenes grandes de forma recurrente, te asignamos una lista de precios de distribuidor. Regístrate y escríbenos para activarla.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/registro" className="btn-primario">Registrarme</Link>
          <a href={enlaceWhatsApp("Hola, quiero información para distribuidores.")} target="_blank" rel="noopener" className="btn-whatsapp"><IconoWhatsApp /> Hablar con ventas</a>
        </div>
      </section>
    </div>
  );
}
