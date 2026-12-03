"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCarrito, type ItemCarrito } from "@/components/carrito-contexto";
import { clienteNavegador } from "@/lib/supabase/navegador";

/** Carga al carrito los mismos productos y cantidades de un pedido anterior. Los precios se recalculan al día. */
export function BotonRepetir({ pedidoId }: { pedidoId: string }) {
  const { agregar } = useCarrito();
  const router = useRouter();
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function repetir() {
    setCargando(true);
    setError(null);
    const supabase = clienteNavegador();
    const { data: items, error } = await supabase.rpc("items_para_repetir", { p_pedido: pedidoId });
    if (error || !items?.length) {
      setCargando(false);
      return setError("No pudimos cargar ese pedido.");
    }
    const ids = (items as { variante_id: string; cantidad: number }[]).map((i) => i.variante_id);
    const { data: variantes } = await supabase
      .from("variantes")
      .select("id, sku, nombre, minimo_compra, multiplo, productos ( nombre, slug, imagenes ( url, orden ) )")
      .in("id", ids);
    type V = { id: string; sku: string; nombre: string; minimo_compra: number; multiplo: number; productos: { nombre: string; slug: string; imagenes: { url: string; orden: number }[] } };
    const porId = new Map(((variantes as unknown as V[]) ?? []).map((v) => [v.id, v]));
    let omitidos = 0;
    for (const i of items as { variante_id: string; cantidad: number }[]) {
      const v = porId.get(i.variante_id);
      if (!v) { omitidos++; continue; }
      const item: ItemCarrito = {
        variante_id: v.id, cantidad: i.cantidad, producto: v.productos.nombre, variante: v.nombre, sku: v.sku, slug: v.productos.slug,
        imagen: [...(v.productos.imagenes ?? [])].sort((a, b) => a.orden - b.orden)[0]?.url ?? null, minimo: v.minimo_compra, multiplo: v.multiplo,
      };
      agregar(item);
    }
    if (omitidos) setError(`${omitidos} producto(s) ya no están disponibles y no se agregaron.`);
    router.push("/carrito");
  }

  return (
    <>
      <button onClick={repetir} disabled={cargando} className="btn-primario">{cargando ? "Cargando…" : "Repetir este pedido"}</button>
      {error && <p className="text-xs text-alerta">{error}</p>}
    </>
  );
}
