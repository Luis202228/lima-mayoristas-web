import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { S, fechaHora, nombreEstado } from "@/lib/formato";
import { enlaceWhatsApp } from "@/lib/sitio";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { IconoWhatsApp } from "@/components/iconos";
import { BotonRepetir } from "./repetir";

export const metadata: Metadata = { title: "Detalle de pedido", robots: { index: false } };

const PASOS = ["pendiente", "confirmado", "pagado", "en_preparacion", "despachado", "entregado"];

export default async function DetallePedido({ params, searchParams }: PageProps<"/cuenta/pedidos/[id]">) {
  const { id } = await params;
  const { nuevo } = await searchParams;
  const supabase = await crearClienteServidor();
  const { data: p } = await supabase
    .from("pedidos")
    .select(`id, numero, estado, subtotal, descuento, costo_envio, total, created_at, direccion_entrega, notas, motivo_cancelacion,
             pedido_detalle ( id, sku, descripcion, cantidad, precio_unitario, subtotal, variante_id, variantes ( productos ( slug ) ) ),
             despachos ( agencia, numero_guia, fecha ), pagos ( monto, metodo, fecha )`)
    .eq("id", id)
    .maybeSingle();
  if (!p) notFound();

  const lineas = p.pedido_detalle as unknown as { id: string; sku: string; descripcion: string; cantidad: number; precio_unitario: number; subtotal: number; variante_id: string; variantes: { productos: { slug: string } } | null }[];
  const mensaje = [
    `Hola Lima Mayoristas, envié el pedido ${p.numero} por la web:`,
    ...lineas.map((l) => `• ${l.cantidad} x ${l.descripcion} (${l.sku}) = ${S(l.subtotal)}`),
    `Total: ${S(p.total)}`,
    "¿Me confirman stock y costo de envío?",
  ].join("\n");
  const indice = PASOS.indexOf(p.estado);
  const dir = (p.direccion_entrega ?? {}) as Record<string, string>;

  return (
    <div className="contenedor max-w-4xl py-8">
      <Link href="/cuenta" className="text-sm underline">← Mis pedidos</Link>
      {nuevo && (
        <div className="mt-4 rounded-lg border border-marca bg-marca/10 p-5">
          <p className="text-lg font-bold text-marca-osc">¡Recibimos tu pedido {p.numero}!</p>
          <p className="mt-1 text-sm">Para avanzar más rápido, envíanos el resumen por WhatsApp. Te confirmamos stock y costo de envío.</p>
          <a href={enlaceWhatsApp(mensaje)} target="_blank" rel="noopener" className="btn-whatsapp mt-4"><IconoWhatsApp /> Enviar por WhatsApp</a>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Pedido {p.numero}</h1>
          <p className="text-sm text-tinta-suave">{fechaHora(p.created_at)}</p>
        </div>
        <span className="rounded-full bg-crema px-3 py-1 text-sm font-semibold">{nombreEstado[p.estado]}</span>
      </div>

      {indice >= 0 && (
        <ol className="mt-6 grid grid-cols-3 gap-2 text-xs sm:grid-cols-6">
          {PASOS.map((paso, i) => (
            <li key={paso} className={`rounded-md border p-2 text-center ${i <= indice ? "border-marca bg-marca/10 font-semibold text-marca-osc" : "border-borde text-tinta-suave"}`}>
              {nombreEstado[paso]}
            </li>
          ))}
        </ol>
      )}
      {p.motivo_cancelacion && <p className="mt-4 text-sm text-alerta">Motivo: {p.motivo_cancelacion}</p>}

      <div className="mt-6 overflow-x-auto rounded-lg border border-borde">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="bg-crema text-left text-xs text-tinta-suave">
            <tr><th className="p-3">Producto</th><th className="p-3 text-right">Cant.</th><th className="p-3 text-right">P. unit.</th><th className="p-3 text-right">Subtotal</th></tr>
          </thead>
          <tbody className="divide-y divide-borde">
            {lineas.map((l) => (
              <tr key={l.id}>
                <td className="p-3">{l.variantes?.productos?.slug ? <Link className="hover:underline" href={`/producto/${l.variantes.productos.slug}`}>{l.descripcion}</Link> : l.descripcion}<div className="text-xs text-tinta-suave">{l.sku}</div></td>
                <td className="p-3 text-right">{l.cantidad}</td>
                <td className="p-3 text-right">{S(l.precio_unitario)}</td>
                <td className="p-3 text-right font-semibold">{S(l.subtotal)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="text-sm">
            <tr><td colSpan={3} className="p-3 text-right">Subtotal</td><td className="p-3 text-right">{S(p.subtotal)}</td></tr>
            {Number(p.descuento) > 0 && <tr><td colSpan={3} className="p-3 text-right">Descuento</td><td className="p-3 text-right">− {S(p.descuento)}</td></tr>}
            {Number(p.costo_envio) > 0 && <tr><td colSpan={3} className="p-3 text-right">Envío</td><td className="p-3 text-right">{S(p.costo_envio)}</td></tr>}
            <tr className="text-base font-bold"><td colSpan={3} className="p-3 text-right">Total</td><td className="p-3 text-right">{S(p.total)}</td></tr>
          </tfoot>
        </table>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="tarjeta p-4 text-sm">
          <p className="font-semibold">Entrega</p>
          <p className="mt-1 text-tinta-suave">{[dir.direccion, dir.distrito, dir.provincia, dir.departamento].filter(Boolean).join(", ") || "Por coordinar"}</p>
          {dir.agencia && <p className="text-tinta-suave">Agencia: {dir.agencia}</p>}
          {(p.despachos as { agencia: string; numero_guia: string | null }[]).map((d, i) => (
            <p key={i} className="mt-2">Despachado por {d.agencia}{d.numero_guia ? ` · Guía ${d.numero_guia}` : ""}</p>
          ))}
        </div>
        <div className="tarjeta flex flex-col gap-3 p-4 text-sm">
          <p className="font-semibold">¿Necesitas lo mismo otra vez?</p>
          <BotonRepetir pedidoId={p.id} />
          <a href={enlaceWhatsApp(`Hola, consulto por mi pedido ${p.numero}.`)} target="_blank" rel="noopener" className="btn-borde"><IconoWhatsApp /> Consultar por este pedido</a>
        </div>
      </div>
    </div>
  );
}
