import type { Metadata } from "next";
import Link from "next/link";
import { buscarProductos, categorias, marcas } from "@/lib/datos";
import { enlaceWhatsApp } from "@/lib/sitio";
import { TarjetaProducto } from "@/components/tarjeta-producto";

export const metadata: Metadata = { title: "Catálogo mayorista", description: "Catálogo de ropa de cama al por mayor con precios por volumen." };

function texto(v: string | string[] | undefined) {
  return typeof v === "string" ? v : undefined;
}

export default async function Catalogo({ searchParams }: PageProps<"/catalogo">) {
  const sp = await searchParams;
  const filtros = {
    q: texto(sp.q),
    categoria: texto(sp.categoria),
    marca: texto(sp.marca),
    orden: texto(sp.orden),
    nuevos: sp.nuevos === "1",
  };
  const [productos, cats, mrcs] = await Promise.all([buscarProductos(filtros), categorias(), marcas()]);
  const catActual = cats.find((c) => c.slug === filtros.categoria);

  const url = (cambios: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const todo = { ...filtros, nuevos: filtros.nuevos ? "1" : undefined, ...cambios };
    Object.entries(todo).forEach(([k, v]) => v && p.set(k, String(v)));
    const s = p.toString();
    return s ? `/catalogo?${s}` : "/catalogo";
  };

  return (
    <div className="contenedor py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">{catActual?.nombre ?? (filtros.q ? `Resultados para “${filtros.q}”` : "Catálogo")}</h1>
      {catActual?.descripcion && <p className="mt-1 text-tinta-suave">{catActual.descripcion}</p>}

      <form action="/catalogo" className="mt-6 flex flex-col gap-3 sm:flex-row" role="search">
        {filtros.categoria && <input type="hidden" name="categoria" value={filtros.categoria} />}
        {filtros.marca && <input type="hidden" name="marca" value={filtros.marca} />}
        <input name="q" defaultValue={filtros.q} type="search" placeholder="Buscar por nombre…" className="campo sm:max-w-sm" />
        <select name="orden" defaultValue={filtros.orden ?? ""} className="campo sm:w-56" aria-label="Ordenar">
          <option value="">Destacados primero</option>
          <option value="precio-asc">Precio: menor a mayor</option>
          <option value="precio-desc">Precio: mayor a menor</option>
          <option value="nombre">Nombre (A-Z)</option>
        </select>
        <button className="btn-primario">Buscar</button>
      </form>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1 text-sm">
        <Link href={url({ categoria: undefined })} className={`whitespace-nowrap rounded-full border px-3 py-1.5 ${!filtros.categoria ? "border-tinta bg-tinta text-white" : "border-borde"}`}>Todas</Link>
        {cats.map((c) => (
          <Link key={c.id} href={url({ categoria: c.slug })} className={`whitespace-nowrap rounded-full border px-3 py-1.5 ${filtros.categoria === c.slug ? "border-tinta bg-tinta text-white" : "border-borde hover:border-tinta"}`}>
            {c.nombre}
          </Link>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-sm">
        {mrcs.map((m) => (
          <Link key={m.id} href={url({ marca: filtros.marca === m.slug ? undefined : m.slug })} className={`rounded-full border px-3 py-1 ${filtros.marca === m.slug ? "border-marca bg-marca/10 font-semibold text-marca-osc" : "border-borde text-tinta-suave hover:border-tinta"}`}>
            {m.nombre}
          </Link>
        ))}
        <Link href={url({ nuevos: filtros.nuevos ? undefined : "1" })} className={`rounded-full border px-3 py-1 ${filtros.nuevos ? "border-marca bg-marca/10 font-semibold text-marca-osc" : "border-borde text-tinta-suave hover:border-tinta"}`}>
          Novedades
        </Link>
      </div>

      <p className="mt-6 text-sm text-tinta-suave">{productos.length} {productos.length === 1 ? "producto" : "productos"}</p>
      {productos.length ? (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {productos.map((p, i) => <TarjetaProducto key={p.id} producto={p} prioridad={i < 4} />)}
        </div>
      ) : (
        <div className="tarjeta mt-3 p-8 text-center">
          <p className="font-semibold">No encontramos productos con esos filtros.</p>
          <p className="mt-1 text-sm text-tinta-suave">
            ¿Buscas algo en especial?{" "}
            <a className="font-semibold text-marca-osc underline" href={enlaceWhatsApp(`Hola, busco: ${filtros.q ?? ""}`)} target="_blank" rel="noopener">Pregúntanos por WhatsApp</a>
          </p>
        </div>
      )}
    </div>
  );
}
