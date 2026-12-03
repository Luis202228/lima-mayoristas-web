import Link from "next/link";
import { S } from "@/lib/formato";
import { preciosDestacados } from "@/lib/precios";
import type { ProductoResumen } from "@/lib/tipos";
import { FotoProducto } from "./foto-producto";

export function TarjetaProducto({ producto, prioridad = false }: { producto: ProductoResumen; prioridad?: boolean }) {
  const { desde, mayor } = preciosDestacados(producto.variantes);
  const medidas = [...new Set(producto.variantes.map((v) => v.atributos.medida).filter(Boolean))];
  const colores = [...new Set(producto.variantes.map((v) => v.atributos.color).filter(Boolean))];
  return (
    <Link href={`/producto/${producto.slug}`} className="group flex flex-col overflow-hidden rounded-lg border border-borde bg-white transition-shadow hover:shadow-md">
      <div className="relative aspect-square overflow-hidden">
        <FotoProducto url={producto.imagenes[0]?.url} alt={producto.imagenes[0]?.alt ?? producto.nombre} prioridad={prioridad} />
        {producto.es_nuevo && <span className="absolute left-2 top-2 rounded bg-marca px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Nuevo</span>}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-tinta-suave">{producto.marcas?.nombre ?? producto.categorias?.nombre}</p>
        <h3 className="text-sm font-semibold leading-snug group-hover:underline sm:text-[15px]">{producto.nombre}</h3>
        <p className="text-xs text-tinta-suave">
          {medidas.length > 0 && `${medidas.length} ${medidas.length === 1 ? "medida" : "medidas"}`}
          {medidas.length > 0 && colores.length > 0 && " · "}
          {colores.length > 0 && `${colores.length} ${colores.length === 1 ? "color" : "colores"}`}
        </p>
        <div className="mt-auto pt-3">
          {mayor && (
            <p className="text-base font-bold text-marca-osc sm:text-lg">
              {S(mayor.precio)} <span className="text-xs font-medium text-tinta-suave">desde {mayor.desde} und.</span>
            </p>
          )}
          {desde !== null && <p className="text-xs text-tinta-suave">Por unidad: {S(desde)}</p>}
        </div>
      </div>
    </Link>
  );
}
