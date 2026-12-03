import Link from "next/link";
import { buscarProductos, categorias } from "@/lib/datos";
import { enlaceWhatsApp } from "@/lib/sitio";
import { TarjetaProducto } from "@/components/tarjeta-producto";
import { IconoCamion, IconoCapas, IconoEtiqueta, IconoFabrica, IconoWhatsApp } from "@/components/iconos";

export default async function Inicio() {
  const [destacados, nuevos, cats] = await Promise.all([
    buscarProductos({ destacados: true, limite: 8 }),
    buscarProductos({ nuevos: true, limite: 4 }),
    categorias(),
  ]);

  return (
    <>
      {/* Portada */}
      <section className="border-b border-borde bg-crema">
        <div className="contenedor grid items-center gap-10 py-14 md:grid-cols-2 md:py-20">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-marca">Fabricantes e importadores · Lima, Perú</p>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">
              Ropa de cama al por mayor, directo de fábrica
            </h1>
            <p className="mt-4 max-w-lg text-base text-tinta-suave sm:text-lg">
              Cobertores, sábanas, edredones y almohadas con precios por volumen para tiendas, distribuidores y emprendedores de todo el Perú.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/catalogo" className="btn-primario">Ver catálogo</Link>
              <Link href="/ventas-por-mayor" className="btn-borde">Quiero comprar por mayor</Link>
            </div>
          </div>
          <ul className="grid grid-cols-2 gap-3 text-sm">
            {[
              { t: "Fabricación propia", d: "Controlamos la calidad desde el taller hasta tu tienda." },
              { t: "Precios por volumen", d: "Mientras más unidades, mejor precio, calculado al instante." },
              { t: "Stock real", d: "Ves la disponibilidad antes de pedir." },
              { t: "Envíos nacionales", d: "Despacho por agencia y delivery en Lima." },
            ].map((x) => (
              <li key={x.t} className="tarjeta p-4">
                <p className="font-semibold">{x.t}</p>
                <p className="mt-1 text-tinta-suave">{x.d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Confianza */}
      <section className="border-b border-borde">
        <div className="contenedor grid grid-cols-2 gap-6 py-8 text-sm md:grid-cols-4">
          {[
            { i: <IconoCamion />, t: "Envíos rápidos", d: "A todo el Perú" },
            { i: <IconoFabrica />, t: "Directo de fábrica", d: "Sin intermediarios" },
            { i: <IconoCapas />, t: "Variedad", d: "Novedades cada temporada" },
            { i: <IconoEtiqueta />, t: "Mejor precio", d: "Escalas por volumen" },
          ].map((x) => (
            <div key={x.t} className="flex items-center gap-3">
              <span className="text-marca">{x.i}</span>
              <div>
                <p className="font-semibold">{x.t}</p>
                <p className="text-tinta-suave">{x.d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Categorías */}
      <section className="contenedor py-14">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-bold">Categorías</h2>
          <Link href="/catalogo" className="text-sm font-semibold underline">Ver todo</Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {cats.map((c) => (
            <Link key={c.id} href={`/catalogo?categoria=${c.slug}`} className="tarjeta flex min-h-24 flex-col justify-end p-4 transition-colors hover:border-tinta">
              <span className="text-sm font-semibold leading-snug">{c.nombre}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Destacados */}
      {destacados.length > 0 && (
        <section className="contenedor pb-14">
          <h2 className="text-2xl font-bold">Más pedidos por nuestros clientes</h2>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {destacados.map((p, i) => <TarjetaProducto key={p.id} producto={p} prioridad={i < 4} />)}
          </div>
        </section>
      )}

      {/* Cómo comprar */}
      <section className="border-y border-borde bg-crema">
        <div className="contenedor py-14">
          <h2 className="text-2xl font-bold">Cómo comprar por mayor</h2>
          <ol className="mt-6 grid gap-4 md:grid-cols-4">
            {[
              ["Elige tus productos", "Agrega medidas, colores y cantidades. El precio por volumen se calcula solo."],
              ["Envía tu pedido", "Regístrate en 1 minuto y envíalo. Te llega un número de pedido."],
              ["Confirma y paga", "Te confirmamos stock y envío por WhatsApp. Paga por transferencia, Yape o Plin."],
              ["Recibe tu mercadería", "Delivery en Lima o envío por agencia a tu ciudad."],
            ].map(([t, d], i) => (
              <li key={t} className="tarjeta p-5">
                <span className="grid size-8 place-items-center rounded-full bg-tinta text-sm font-bold text-white">{i + 1}</span>
                <p className="mt-3 font-semibold">{t}</p>
                <p className="mt-1 text-sm text-tinta-suave">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Novedades */}
      {nuevos.length > 0 && (
        <section className="contenedor py-14">
          <h2 className="text-2xl font-bold">Novedades</h2>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {nuevos.map((p) => <TarjetaProducto key={p.id} producto={p} />)}
          </div>
        </section>
      )}

      {/* Llamado final */}
      <section className="contenedor pb-4">
        <div className="flex flex-col items-start justify-between gap-6 rounded-lg bg-tinta p-8 text-white md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-bold">¿Tienes una tienda o quieres revender?</h2>
            <p className="mt-2 text-white/70">Regístrate como cliente mayorista o escríbenos y te ayudamos a armar tu primer pedido.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/registro" className="btn bg-white text-tinta hover:bg-crema">Registrarme</Link>
            <a href={enlaceWhatsApp("Hola Lima Mayoristas, quiero comprar por mayor.")} target="_blank" rel="noopener" className="btn-whatsapp">
              <IconoWhatsApp /> WhatsApp
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
