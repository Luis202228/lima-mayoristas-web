import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPersonal } from "@/lib/personal";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { S, fechaHora, nombreCanal, nombreEstado } from "@/lib/formato";
import { Demo, EtiquetaEstado, Titulo } from "../../componentes";
import { FormAccion } from "../../ui";
import { aplicarDescuento, cambiarEstado, registrarDespacho, registrarPago } from "../../acciones";

export const metadata = { title: "Pedido" };

// Transiciones que ofrece la pantalla (la base de datos valida rol y transición)
const SIGUIENTES: Record<string, string[]> = {
  pendiente: ["confirmado", "cancelado"],
  confirmado: ["en_preparacion", "cancelado"], // "pagado" se marca solo al registrar los pagos
  pagado: ["en_preparacion", "cancelado"],
  en_preparacion: ["despachado", "cancelado"],
  despachado: ["entregado"],
};
const PERMISO: Record<string, string[]> = {
  confirmado: ["vendedor", "admin", "gerente"], pagado: ["vendedor", "admin", "gerente"], cancelado: ["vendedor", "admin", "gerente"],
  en_preparacion: ["almacen", "vendedor", "admin", "gerente"], despachado: ["almacen", "vendedor", "admin", "gerente"], entregado: ["almacen", "vendedor", "admin", "gerente"],
};

type Detalle = { id: string; sku: string; descripcion: string; cantidad: number; precio_unitario: number; escala_desde: number; subtotal: number };

export default async function PedidoAdmin({ params }: PageProps<"/admin/pedidos/[id]">) {
  const u = await exigirPersonal(["vendedor", "almacen", "admin", "gerente"]);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const s = await crearClienteServidor();
  const { data: p } = await s.from("pedidos")
    .select(`*, empresas ( razon_social, numero_documento, tipo_documento, telefono, categoria_comercial ),
             cliente:perfiles!pedidos_cliente_id_fkey ( nombre, celular ),
             pedido_detalle ( id, sku, descripcion, cantidad, precio_unitario, escala_desde, subtotal ),
             pagos ( id, monto, metodo, referencia, fecha ), despachos ( id, agencia, numero_guia, costo, fecha )`)
    .eq("id", id).maybeSingle();
  if (!p) notFound();
  const detalle = (p.pedido_detalle as Detalle[]) ?? [];
  const pagos = (p.pagos as { id: string; monto: number; metodo: string; referencia: string | null; fecha: string }[]) ?? [];
  const despachos = (p.despachos as { id: string; agencia: string; numero_guia: string | null; costo: number | null; fecha: string }[]) ?? [];
  const pagado = pagos.reduce((a, x) => a + Number(x.monto), 0);
  const saldo = Number(p.total) - pagado;

  let costos: Record<string, number> = {};
  if (u.veFinanzas && detalle.length) {
    const { data } = await s.from("pedido_costos").select("pedido_detalle_id, costo_unitario").in("pedido_detalle_id", detalle.map((d) => d.id));
    costos = Object.fromEntries((data ?? []).map((c) => [c.pedido_detalle_id, Number(c.costo_unitario)]));
  }
  const costoTotal = detalle.reduce((a, d) => a + (costos[d.id] ?? 0) * d.cantidad, 0);
  const margen = Number(p.subtotal) - Number(p.descuento) - costoTotal;

  const opciones = (SIGUIENTES[p.estado] ?? []).filter((e) => PERMISO[e]?.includes(u.rol));
  const dir = (p.direccion_entrega ?? {}) as Record<string, string>;
  const cliente = p.cliente as { nombre: string; celular: string | null } | null;
  const empresa = p.empresas as { razon_social: string; numero_documento: string; tipo_documento: string; telefono: string | null; categoria_comercial: string } | null;
  const cel = (cliente?.celular || empresa?.telefono || "").replace(/\D/g, "");
  const abierto = !["cancelado", "vencido", "entregado"].includes(p.estado);

  return (
    <div>
      <Link href="/admin/pedidos" className="text-sm text-tinta-suave">← Pedidos</Link>
      <Titulo accion={<EtiquetaEstado estado={p.estado} />}>Pedido {p.numero}<Demo si={p.es_demo} /></Titulo>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <section className="tarjeta overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="bg-crema text-left text-xs uppercase text-tinta-suave">
                <tr><th className="p-3">Producto</th><th className="p-3 text-right">Cant.</th><th className="p-3 text-right">Precio</th><th className="p-3 text-right">Subtotal</th>{u.veFinanzas && <th className="p-3 text-right">Costo</th>}</tr>
              </thead>
              <tbody>
                {detalle.map((d) => (
                  <tr key={d.id} className="border-t border-borde">
                    <td className="p-3">{d.descripcion}<span className="block text-xs text-tinta-suave">{d.sku} · escala desde {d.escala_desde}</span></td>
                    <td className="p-3 text-right tabular-nums">{d.cantidad}</td>
                    <td className="p-3 text-right tabular-nums">{S(d.precio_unitario)}</td>
                    <td className="p-3 text-right tabular-nums">{S(d.subtotal)}</td>
                    {u.veFinanzas && <td className="p-3 text-right tabular-nums text-tinta-suave">{costos[d.id] !== undefined ? S(costos[d.id]) : "—"}</td>}
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-borde text-right">
                <tr><td colSpan={3} className="px-3 pt-3">Subtotal</td><td className="px-3 pt-3 tabular-nums">{S(p.subtotal)}</td></tr>
                <tr><td colSpan={3} className="px-3">Descuento</td><td className="px-3 tabular-nums">− {S(p.descuento)}</td></tr>
                <tr><td colSpan={3} className="px-3">Envío</td><td className="px-3 tabular-nums">{S(p.costo_envio)}</td></tr>
                <tr className="text-base font-bold"><td colSpan={3} className="px-3 pb-3">Total</td><td className="px-3 pb-3 tabular-nums">{S(p.total)}</td></tr>
              </tfoot>
            </table>
            {u.veFinanzas && costoTotal > 0 && (
              <p className="border-t border-borde p-3 text-sm text-tinta-suave">Margen bruto del pedido: <strong className="text-tinta">{S(margen)}</strong> ({((margen / Math.max(1, Number(p.subtotal) - Number(p.descuento))) * 100).toFixed(1)}%). Solo lo ve gerencia y administración.</p>
            )}
          </section>

          {abierto && opciones.length > 0 && (
            <section className="tarjeta p-4">
              <h2 className="mb-3 font-bold">Cambiar estado</h2>
              <FormAccion accion={cambiarEstado} boton="Aplicar" className="space-y-3">
                <input type="hidden" name="pedido" value={p.id} />
                <div className="flex flex-wrap gap-3">
                  {opciones.map((e, i) => (
                    <label key={e} className="flex items-center gap-2 rounded-md border border-borde px-3 py-2 text-sm">
                      <input type="radio" name="estado" value={e} defaultChecked={i === 0} required /> {nombreEstado[e]}
                    </label>
                  ))}
                </div>
                <input name="motivo" placeholder="Motivo (obligatorio si cancelas)" className="campo" />
                <p className="text-xs text-tinta-suave">Al confirmar se reserva el stock. Al despachar se descuenta. Al cancelar se libera.</p>
              </FormAccion>
            </section>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <section className="tarjeta p-4">
              <h2 className="mb-2 font-bold">Pagos</h2>
              <ul className="mb-3 space-y-1 text-sm">
                {pagos.map((g) => <li key={g.id} className="flex justify-between"><span>{g.fecha} · {g.metodo}{g.referencia ? ` · ${g.referencia}` : ""}</span><strong className="tabular-nums">{S(g.monto)}</strong></li>)}
                {!pagos.length && <li className="text-tinta-suave">Sin pagos registrados.</li>}
              </ul>
              <p className="mb-3 text-sm">Saldo: <strong className={saldo > 0 ? "text-alerta" : "text-marca-osc"}>{S(saldo)}</strong></p>
              {abierto && ["vendedor", "admin", "gerente"].includes(u.rol) && p.estado !== "pendiente" && saldo > 0 && (
                <FormAccion accion={registrarPago} boton="Registrar pago" variante="borde" className="space-y-2">
                  <input type="hidden" name="pedido" value={p.id} />
                  <div className="grid grid-cols-2 gap-2">
                    <input name="monto" type="number" step="0.01" min="0.01" defaultValue={saldo.toFixed(2)} className="campo" required aria-label="Monto" />
                    <select name="metodo" className="campo" aria-label="Método">
                      {["transferencia", "yape", "plin", "efectivo", "tarjeta", "otro"].map((m) => <option key={m}>{m}</option>)}
                    </select>
                  </div>
                  <input name="referencia" placeholder="N.º de operación" className="campo" />
                </FormAccion>
              )}
            </section>
            <section className="tarjeta p-4">
              <h2 className="mb-2 font-bold">Despacho</h2>
              <ul className="mb-3 space-y-1 text-sm">
                {despachos.map((d) => <li key={d.id}>{d.fecha} · {d.agencia}{d.numero_guia ? ` · guía ${d.numero_guia}` : ""}{d.costo ? ` · ${S(d.costo)}` : ""}</li>)}
                {!despachos.length && <li className="text-tinta-suave">Sin despacho registrado.</li>}
              </ul>
              {["confirmado", "pagado", "en_preparacion", "despachado"].includes(p.estado) && (
                <FormAccion accion={registrarDespacho} boton="Registrar envío" variante="borde" className="space-y-2">
                  <input type="hidden" name="pedido" value={p.id} />
                  <input name="agencia" placeholder="Agencia (Shalom, Olva, Marvisur…)" defaultValue={dir.agencia ?? ""} className="campo" required />
                  <div className="grid grid-cols-2 gap-2">
                    <input name="guia" placeholder="N.º de guía" className="campo" />
                    <input name="costo" type="number" step="0.01" min="0" placeholder="Costo S/" className="campo" />
                  </div>
                </FormAccion>
              )}
            </section>
          </div>

          {["pendiente", "confirmado"].includes(p.estado) && ["vendedor", "admin", "gerente"].includes(u.rol) && (
            <section className="tarjeta p-4">
              <h2 className="mb-1 font-bold">Descuento y envío</h2>
              <p className="mb-3 text-xs text-tinta-suave">Si el descuento deja el pedido bajo el margen mínimo, solo gerencia puede aprobarlo.</p>
              <FormAccion accion={aplicarDescuento} boton="Guardar montos" variante="borde" className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="pedido" value={p.id} />
                <label className="text-sm">Descuento S/<input name="descuento" type="number" step="0.01" min="0" defaultValue={Number(p.descuento)} className="campo w-32" /></label>
                <label className="text-sm">Envío S/<input name="envio" type="number" step="0.01" min="0" defaultValue={Number(p.costo_envio)} className="campo w-32" /></label>
              </FormAccion>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <section className="tarjeta p-4 text-sm">
            <h2 className="mb-2 font-bold">Cliente</h2>
            <p className="font-semibold">{empresa?.razon_social}</p>
            <p className="text-tinta-suave">{empresa?.tipo_documento} {empresa?.numero_documento} · {empresa?.categoria_comercial}</p>
            {cliente && <p className="mt-2">{cliente.nombre}{cliente.celular ? ` · ${cliente.celular}` : ""}</p>}
            {cel && (
              <a className="btn-whatsapp mt-3 w-full py-2" target="_blank" rel="noopener"
                 href={`https://wa.me/${cel.length === 9 ? "51" + cel : cel}?text=${encodeURIComponent(`Hola ${cliente?.nombre ?? ""}, le escribimos de Lima Mayoristas sobre su pedido ${p.numero}.`)}`}>
                Escribir por WhatsApp
              </a>
            )}
          </section>
          <section className="tarjeta p-4 text-sm">
            <h2 className="mb-2 font-bold">Entrega</h2>
            <p>{dir.direccion || "—"}</p>
            <p className="text-tinta-suave">{[dir.distrito, dir.provincia, dir.departamento].filter(Boolean).join(", ")}</p>
            {dir.agencia && <p className="mt-1">Agencia: {dir.agencia}</p>}
            {p.notas && <p className="mt-2 rounded bg-crema p-2">“{p.notas}”</p>}
          </section>
          <section className="tarjeta p-4 text-sm">
            <h2 className="mb-2 font-bold">Historial</h2>
            <ul className="space-y-1 text-tinta-suave">
              <li>Creado: {fechaHora(p.created_at)} · {nombreCanal[p.canal]}</li>
              {p.estado === "pendiente" && p.vence_en && <li>Vence: {fechaHora(p.vence_en)}</li>}
              {p.confirmado_en && <li>Confirmado: {fechaHora(p.confirmado_en)}</li>}
              {p.pagado_en && <li>Pagado: {fechaHora(p.pagado_en)}</li>}
              {p.despachado_en && <li>Despachado: {fechaHora(p.despachado_en)}</li>}
              {p.entregado_en && <li>Entregado: {fechaHora(p.entregado_en)}</li>}
              {p.motivo_cancelacion && <li className="text-alerta">Motivo: {p.motivo_cancelacion}</li>}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
