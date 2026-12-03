"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useCarrito } from "@/components/carrito-contexto";
import { IconoWhatsApp } from "@/components/iconos";
import { S, nombreDisponibilidad } from "@/lib/formato";
import { escalaPara } from "@/lib/precios";
import { enlaceWhatsApp } from "@/lib/sitio";
import type { Disponibilidad, Producto } from "@/lib/tipos";

const ORDEN_ATRIBUTOS = ["medida", "color", "diseno", "material", "gramaje"];
const NOMBRE_ATRIBUTO: Record<string, string> = { medida: "Medida", color: "Color", diseno: "Diseño", material: "Material", gramaje: "Gramaje" };

export function SelectorProducto({ producto, disponibilidad }: { producto: Producto; disponibilidad: Record<string, Disponibilidad> }) {
  const { agregar } = useCarrito();
  const claves = useMemo(
    () => ORDEN_ATRIBUTOS.filter((k) => producto.variantes.some((v) => v.atributos[k])),
    [producto.variantes],
  );
  const [eleccion, setEleccion] = useState<Record<string, string>>(() => ({ ...producto.variantes[0]?.atributos }));
  const variante =
    producto.variantes.find((v) => claves.every((k) => v.atributos[k] === eleccion[k])) ?? producto.variantes[0];
  const [cantidad, setCantidad] = useState(Math.max(variante?.minimo_compra ?? 1, 1));
  const [agregado, setAgregado] = useState(false);

  if (!variante) return null;
  const disp = disponibilidad[variante.id];
  const agotado = disp?.estado === "agotado";
  const escala = escalaPara(variante.escalas_precio, cantidad);
  const imagen = producto.imagenes.find((i) => i.variante_id === variante.id) ?? producto.imagenes[0];

  const opciones = (k: string) => [...new Set(producto.variantes.map((v) => v.atributos[k]).filter(Boolean))];
  const existe = (k: string, valor: string) =>
    producto.variantes.some((v) => v.atributos[k] === valor && claves.filter((c) => c !== k).every((c) => v.atributos[c] === eleccion[c]));

  function elegir(k: string, valor: string) {
    const nueva = { ...eleccion, [k]: valor };
    // Si la combinación no existe, toma la primera variante con ese valor
    if (!producto.variantes.some((v) => claves.every((c) => v.atributos[c] === nueva[c]))) {
      const v = producto.variantes.find((x) => x.atributos[k] === valor);
      if (v) return setEleccion({ ...v.atributos });
    }
    setEleccion(nueva);
  }

  function onAgregar() {
    agregar({
      variante_id: variante.id,
      cantidad,
      producto: producto.nombre,
      variante: variante.nombre,
      sku: variante.sku,
      slug: producto.slug,
      imagen: imagen?.url ?? null,
      minimo: variante.minimo_compra,
      multiplo: variante.multiplo,
    });
    setAgregado(true);
  }

  const paso = variante.multiplo || 1;
  const minimo = Math.max(variante.minimo_compra, 1);

  return (
    <div className="mt-6 space-y-6">
      {claves.map((k) => (
        <fieldset key={k}>
          <legend className="text-sm font-semibold">
            {NOMBRE_ATRIBUTO[k] ?? k}: <span className="font-normal text-tinta-suave">{eleccion[k]}</span>
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {opciones(k).map((valor) => (
              <button
                key={valor}
                type="button"
                onClick={() => elegir(k, valor)}
                aria-pressed={eleccion[k] === valor}
                className={`rounded-md border px-3 py-2 text-sm ${eleccion[k] === valor ? "border-tinta bg-tinta text-white" : existe(k, valor) ? "border-borde hover:border-tinta" : "border-dashed border-borde text-tinta-suave"}`}
              >
                {valor}
              </button>
            ))}
          </div>
        </fieldset>
      ))}

      <div className="rounded-lg border border-borde">
        <div className="flex items-center justify-between border-b border-borde px-4 py-2 text-xs text-tinta-suave">
          <span>SKU {variante.sku}</span>
          {disp && (
            <span className={`font-semibold ${agotado ? "text-alerta" : disp.estado === "pocas" ? "text-amber-700" : "text-marca-osc"}`}>
              {nombreDisponibilidad[disp.estado]}
              {disp.disponible !== null && !agotado ? ` · ${disp.disponible} disponibles` : ""}
            </span>
          )}
        </div>
        <table className="w-full text-sm">
          <caption className="sr-only">Precios por cantidad</caption>
          <thead>
            <tr className="text-left text-xs text-tinta-suave">
              <th className="px-4 py-2 font-medium">Cantidad</th>
              <th className="px-4 py-2 text-right font-medium">Precio por unidad</th>
            </tr>
          </thead>
          <tbody>
            {variante.escalas_precio.map((e, i) => {
              const hasta = variante.escalas_precio[i + 1]?.cantidad_min;
              const activa = escala?.cantidad_min === e.cantidad_min;
              return (
                <tr key={e.cantidad_min} className={activa ? "bg-marca/10 font-semibold" : ""}>
                  <td className="px-4 py-2">{hasta ? `${e.cantidad_min} a ${hasta - 1} und.` : `${e.cantidad_min} und. o más`}</td>
                  <td className="px-4 py-2 text-right">{S(e.precio)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div>
          <label htmlFor="cantidad" className="etiqueta">Cantidad</label>
          <div className="flex items-center rounded-md border border-borde">
            <button type="button" className="h-11 w-11 text-lg" onClick={() => setCantidad((c) => Math.max(minimo, c - paso))} aria-label="Menos">−</button>
            <input
              id="cantidad"
              type="number"
              inputMode="numeric"
              min={minimo}
              step={paso}
              value={cantidad}
              onChange={(e) => setCantidad(Math.max(minimo, parseInt(e.target.value || "0", 10) || minimo))}
              className="h-11 w-20 border-x border-borde text-center font-semibold outline-none"
            />
            <button type="button" className="h-11 w-11 text-lg" onClick={() => setCantidad((c) => c + paso)} aria-label="Más">+</button>
          </div>
        </div>
        <div className="flex-1">
          <p className="text-sm text-tinta-suave">Subtotal estimado</p>
          <p className="text-2xl font-bold">{escala ? S(escala.precio * cantidad) : "—"}</p>
        </div>
      </div>
      {(minimo > 1 || paso > 1) && (
        <p className="text-xs text-tinta-suave">
          {minimo > 1 && `Compra mínima: ${minimo} unidades. `}
          {paso > 1 && `Se vende en múltiplos de ${paso}.`}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={onAgregar} disabled={agotado || !escala} className="btn-primario flex-1 py-3.5">
          {agotado ? "Agotado" : "Agregar al pedido"}
        </button>
        <a
          href={enlaceWhatsApp(`Hola Lima Mayoristas, quiero información de ${producto.nombre} (${variante.nombre}, SKU ${variante.sku}).`)}
          target="_blank"
          rel="noopener"
          className="btn-whatsapp"
        >
          <IconoWhatsApp /> Consultar
        </a>
      </div>
      {agregado && (
        <p className="rounded-md bg-marca/10 p-3 text-sm text-marca-osc" role="status">
          Agregado a tu pedido. <Link href="/carrito" className="font-semibold underline">Ver mi pedido</Link>
        </p>
      )}
    </div>
  );
}
