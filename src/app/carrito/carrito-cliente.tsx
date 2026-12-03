"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useCarrito } from "@/components/carrito-contexto";
import { FotoProducto } from "@/components/foto-producto";
import { S } from "@/lib/formato";
import { clienteNavegador } from "@/lib/supabase/navegador";
import { enviarPedido } from "./acciones";

type Linea = {
  variante_id: string;
  precio_unitario: number | null;
  escala_desde: number | null;
  subtotal: number;
  disponible: number;
  error: string | null;
};

type Direccion = { id: string; etiqueta: string; direccion: string; distrito: string | null; provincia: string | null; departamento: string; agencia_preferida: string | null; predeterminada: boolean };

export function CarritoCliente({ conSesion, conEmpresa }: { conSesion: boolean; conEmpresa: boolean }) {
  const { items, listo, fijarCantidad, quitar, vaciar } = useCarrito();
  const router = useRouter();
  const [lineas, setLineas] = useState<Record<string, Linea>>({});
  const [cotizando, setCotizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const [direcciones, setDirecciones] = useState<Direccion[]>([]);
  const [dir, setDir] = useState({ departamento: "Lima", provincia: "", distrito: "", direccion: "", agencia: "", referencia: "" });
  const [notas, setNotas] = useState("");

  const clave = useMemo(() => JSON.stringify(items.map((i) => [i.variante_id, i.cantidad])), [items]);

  // Precios siempre calculados por el servidor
  useEffect(() => {
    if (!listo) return;
    const lista = JSON.parse(clave) as [string, number][];
    if (!lista.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLineas({});
      return;
    }
    let vigente = true;
    setCotizando(true);
    const t = setTimeout(async () => {
      const { data, error } = await clienteNavegador().rpc("cotizar", {
        p_items: lista.map(([variante_id, cantidad]) => ({ variante_id, cantidad })),
      });
      if (!vigente) return;
      setCotizando(false);
      if (error) return setError("No pudimos calcular los precios. Revisa tu conexión.");
      setError(null);
      setLineas(Object.fromEntries(((data as Linea[]) ?? []).map((l) => [l.variante_id, l])));
    }, 300);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [clave, listo]);

  useEffect(() => {
    if (!conEmpresa) return;
    clienteNavegador()
      .from("direcciones")
      .select("id, etiqueta, direccion, distrito, provincia, departamento, agencia_preferida, predeterminada")
      .order("predeterminada", { ascending: false })
      .then(({ data }: { data: unknown }) => {
        const lista = (data as Direccion[]) ?? [];
        setDirecciones(lista);
        if (lista[0]) usarDireccion(lista[0]);
      });
  }, [conEmpresa]);

  function usarDireccion(d: Direccion) {
    setDir({ departamento: d.departamento, provincia: d.provincia ?? "", distrito: d.distrito ?? "", direccion: d.direccion, agencia: d.agencia_preferida ?? "", referencia: "" });
  }

  const total = items.reduce((s, i) => s + (lineas[i.variante_id]?.subtotal ?? 0), 0);
  const hayErrores = items.some((i) => lineas[i.variante_id]?.error);
  const precioCompleto = items.every((i) => lineas[i.variante_id]);

  function onEnviar() {
    setError(null);
    if (!conSesion) return router.push("/ingresar?siguiente=/carrito");
    if (!conEmpresa) return router.push("/cuenta/completar?siguiente=/carrito");
    if (!dir.direccion.trim() && !dir.agencia.trim()) return setError("Indica una dirección de entrega o la agencia para el envío.");
    iniciar(async () => {
      const r = await enviarPedido(items.map((i) => ({ variante_id: i.variante_id, cantidad: i.cantidad })), dir, notas);
      if (r.ok) {
        vaciar();
        router.push(`/cuenta/pedidos/${r.id}?nuevo=1`);
      } else if (r.necesitaSesion) {
        router.push("/ingresar?siguiente=/carrito");
      } else if (r.necesitaEmpresa) {
        router.push("/cuenta/completar?siguiente=/carrito");
      } else {
        setError(r.error);
      }
    });
  }

  if (!listo) return <p className="mt-6 text-tinta-suave">Cargando tu pedido…</p>;
  if (!items.length)
    return (
      <div className="tarjeta mt-6 p-10 text-center">
        <p className="font-semibold">Tu pedido está vacío.</p>
        <Link href="/catalogo" className="btn-primario mt-4">Ver catálogo</Link>
      </div>
    );

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
      <ul className="divide-y divide-borde rounded-lg border border-borde">
        {items.map((i) => {
          const l = lineas[i.variante_id];
          const paso = i.multiplo || 1;
          return (
            <li key={i.variante_id} className="flex gap-4 p-4">
              <Link href={`/producto/${i.slug}`} className="relative size-20 shrink-0 overflow-hidden rounded border border-borde">
                <FotoProducto url={i.imagen} alt={i.producto} tamanos="80px" />
              </Link>
              <div className="flex flex-1 flex-col gap-2">
                <div className="flex justify-between gap-3">
                  <div>
                    <Link href={`/producto/${i.slug}`} className="font-semibold hover:underline">{i.producto}</Link>
                    <p className="text-sm text-tinta-suave">{i.variante} · {i.sku}</p>
                  </div>
                  <p className="whitespace-nowrap font-semibold">{l ? S(l.subtotal) : "…"}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <div className="flex items-center rounded-md border border-borde">
                    <button className="h-9 w-9" onClick={() => fijarCantidad(i.variante_id, Math.max(i.minimo, i.cantidad - paso))} aria-label="Menos">−</button>
                    <input
                      type="number"
                      min={i.minimo}
                      step={paso}
                      value={i.cantidad}
                      onChange={(e) => fijarCantidad(i.variante_id, Math.max(1, parseInt(e.target.value || "1", 10)))}
                      className="h-9 w-16 border-x border-borde text-center outline-none"
                      aria-label="Cantidad"
                    />
                    <button className="h-9 w-9" onClick={() => fijarCantidad(i.variante_id, i.cantidad + paso)} aria-label="Más">+</button>
                  </div>
                  {l?.precio_unitario != null && (
                    <span className="text-tinta-suave">
                      {S(l.precio_unitario)} c/u{l.escala_desde && l.escala_desde > 1 ? ` · precio desde ${l.escala_desde} und.` : ""}
                    </span>
                  )}
                  <button onClick={() => quitar(i.variante_id)} className="ml-auto text-alerta underline">Quitar</button>
                </div>
                {l?.error && <p className="text-sm font-medium text-alerta">{l.error}</p>}
              </div>
            </li>
          );
        })}
      </ul>

      <aside className="h-fit space-y-4 rounded-lg border border-borde p-5 lg:sticky lg:top-32">
        <div className="flex items-baseline justify-between">
          <span className="font-semibold">Total estimado</span>
          <span className="text-2xl font-bold">{precioCompleto ? S(total) : "…"}</span>
        </div>
        <p className="text-xs text-tinta-suave">Precios con IGV. El costo de envío se confirma por WhatsApp según tu ciudad.</p>

        {conEmpresa && (
          <div className="space-y-3 border-t border-borde pt-4">
            <p className="text-sm font-semibold">Entrega</p>
            {direcciones.length > 1 && (
              <select className="campo" onChange={(e) => { const d = direcciones.find((x) => x.id === e.target.value); if (d) usarDireccion(d); }}>
                {direcciones.map((d) => <option key={d.id} value={d.id}>{d.etiqueta}: {d.direccion}</option>)}
              </select>
            )}
            <div className="grid grid-cols-2 gap-2">
              <input className="campo" placeholder="Departamento" value={dir.departamento} onChange={(e) => setDir({ ...dir, departamento: e.target.value })} />
              <input className="campo" placeholder="Provincia" value={dir.provincia} onChange={(e) => setDir({ ...dir, provincia: e.target.value })} />
            </div>
            <input className="campo" placeholder="Distrito" value={dir.distrito} onChange={(e) => setDir({ ...dir, distrito: e.target.value })} />
            <input className="campo" placeholder="Dirección" value={dir.direccion} onChange={(e) => setDir({ ...dir, direccion: e.target.value })} />
            <input className="campo" placeholder="Agencia de transporte (provincias)" value={dir.agencia} onChange={(e) => setDir({ ...dir, agencia: e.target.value })} />
            <textarea className="campo" rows={2} placeholder="Notas para tu pedido (opcional)" value={notas} onChange={(e) => setNotas(e.target.value)} />
          </div>
        )}

        {error && <p className="rounded-md bg-alerta/10 p-3 text-sm text-alerta" role="alert">{error}</p>}
        <button onClick={onEnviar} disabled={enviando || cotizando || hayErrores || !precioCompleto} className="btn-primario w-full py-3.5">
          {enviando ? "Enviando…" : !conSesion ? "Ingresar para enviar mi pedido" : !conEmpresa ? "Completar mis datos y enviar" : "Enviar pedido"}
        </button>
        {hayErrores && <p className="text-xs text-alerta">Corrige las cantidades marcadas para continuar.</p>}
        <p className="text-xs text-tinta-suave">Al enviar, recibes un número de pedido y lo confirmamos contigo por WhatsApp.</p>
      </aside>
    </div>
  );
}
