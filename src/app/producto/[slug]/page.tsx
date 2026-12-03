import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { disponibilidad, productoPorSlug } from "@/lib/datos";
import { sitio } from "@/lib/sitio";
import { preciosDestacados } from "@/lib/precios";
import { FotoProducto } from "@/components/foto-producto";
import { SelectorProducto } from "./selector";

export async function generateMetadata({ params }: PageProps<"/producto/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = await productoPorSlug(slug);
  if (!p) return { title: "Producto no encontrado" };
  return {
    title: p.nombre,
    description: p.descripcion ?? `${p.nombre} al por mayor. Precios por volumen y envíos a todo el Perú.`,
    openGraph: { images: p.imagenes[0]?.url ? [p.imagenes[0].url] : [] },
  };
}

export default async function PaginaProducto({ params }: PageProps<"/producto/[slug]">) {
  const { slug } = await params;
  const producto = await productoPorSlug(slug);
  if (!producto) notFound();
  const disp = await disponibilidad(producto.variantes.map((v) => v.id));
  const { desde } = preciosDestacados(producto.variantes);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: producto.nombre,
    description: producto.descripcion ?? undefined,
    brand: producto.marcas ? { "@type": "Brand", name: producto.marcas.nombre } : undefined,
    image: producto.imagenes.map((i) => i.url),
    offers: desde !== null ? { "@type": "AggregateOffer", priceCurrency: "PEN", lowPrice: Math.min(...producto.variantes.flatMap((v) => v.escalas_precio.map((e) => e.precio))), highPrice: desde, url: `${sitio.url}/producto/${producto.slug}` } : undefined,
  };

  const specs = [
    ["Composición", producto.composicion],
    ["Contenido del paquete", producto.contenido_paquete],
    ["Cuidados", producto.cuidados],
    ["Tiempo de despacho", producto.tiempo_despacho],
  ].filter(([, v]) => v);

  return (
    <div className="contenedor py-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav className="text-xs text-tinta-suave" aria-label="Ruta">
        <Link href="/catalogo" className="hover:underline">Catálogo</Link>
        {producto.categorias && (
          <> / <Link href={`/catalogo?categoria=${producto.categorias.slug}`} className="hover:underline">{producto.categorias.nombre}</Link></>
        )}
      </nav>

      <div className="mt-4 grid gap-8 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="relative aspect-square overflow-hidden rounded-lg border border-borde">
            <FotoProducto url={producto.imagenes[0]?.url} alt={producto.imagenes[0]?.alt ?? producto.nombre} prioridad tamanos="(max-width: 1024px) 100vw, 50vw" />
          </div>
          {producto.imagenes.length > 1 && (
            <div className="grid grid-cols-5 gap-2">
              {producto.imagenes.slice(1, 6).map((img) => (
                <div key={img.id} className="relative aspect-square overflow-hidden rounded border border-borde">
                  <FotoProducto url={img.url} alt={img.alt ?? producto.nombre} tamanos="20vw" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          {producto.marcas && <p className="text-xs font-bold uppercase tracking-widest text-marca">{producto.marcas.nombre}</p>}
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{producto.nombre}</h1>
          {producto.descripcion && <p className="mt-3 text-tinta-suave">{producto.descripcion}</p>}
          <SelectorProducto producto={producto} disponibilidad={disp} />
        </div>
      </div>

      <div className="mt-12 grid gap-8 lg:grid-cols-2">
        {producto.beneficios.length > 0 && (
          <section>
            <h2 className="text-lg font-bold">Beneficios</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {producto.beneficios.map((b) => <li key={b} className="flex gap-2"><span className="text-marca">✓</span>{b}</li>)}
            </ul>
          </section>
        )}
        {specs.length > 0 && (
          <section>
            <h2 className="text-lg font-bold">Especificaciones</h2>
            <dl className="mt-3 divide-y divide-borde rounded-lg border border-borde text-sm">
              {specs.map(([k, v]) => (
                <div key={k} className="grid grid-cols-3 gap-3 p-3">
                  <dt className="font-medium text-tinta-suave">{k}</dt>
                  <dd className="col-span-2">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </div>
  );
}
