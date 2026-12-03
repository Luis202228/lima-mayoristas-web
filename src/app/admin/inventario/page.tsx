import { exigirPersonal } from "@/lib/personal";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { fechaHora } from "@/lib/formato";
import { Demo, Titulo } from "../componentes";
import { FormAccion } from "../ui";
import { fijarMinimo, moverStock } from "../acciones";

export const metadata = { title: "Inventario" };

type Fila = {
  id: string; sku: string; nombre: string; activa: boolean; es_demo: boolean;
  productos: { nombre: string } | null;
  stock: { fisico: number; reservado: number; defectuoso: number; en_transito: number; minimo_alerta: number }[];
};
type Mov = { id: number; tipo: string; delta_fisico: number; delta_reservado: number; fisico_resultante: number; motivo: string; created_at: string; variantes: { sku: string } | null; pedidos: { numero: string } | null };

const NOMBRE_MOV: Record<string, string> = { entrada: "Entrada", salida: "Salida", ajuste: "Ajuste", reserva: "Reserva", liberacion: "Liberación", despacho: "Despacho", devolucion: "Devolución" };

export default async function Inventario({ searchParams }: PageProps<"/admin/inventario">) {
  const u = await exigirPersonal(["almacen", "vendedor", "admin", "gerente"]);
  const puedeMover = ["almacen", "admin", "gerente"].includes(u.rol);
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().replace(/[%,()]/g, "") : "";
  const bajo = sp.bajo === "1";
  const s = await crearClienteServidor();
  let c = s.from("variantes").select("id, sku, nombre, activa, es_demo, productos ( nombre ), stock ( fisico, reservado, defectuoso, en_transito, minimo_alerta )").order("sku").limit(1000);
  if (q) c = c.ilike("sku", `%${q}%`);
  const [{ data, error }, movs] = await Promise.all([
    c,
    puedeMover
      ? s.from("movimientos_inventario").select("id, tipo, delta_fisico, delta_reservado, fisico_resultante, motivo, created_at, variantes ( sku ), pedidos ( numero )").order("id", { ascending: false }).limit(30)
      : Promise.resolve({ data: [] }),
  ]);
  let filas = ((data as unknown as Fila[]) ?? []).map((v) => {
    const st = v.stock[0] ?? { fisico: 0, reservado: 0, defectuoso: 0, en_transito: 0, minimo_alerta: 0 };
    return { ...v, st, disp: st.fisico - st.reservado };
  });
  if (bajo) filas = filas.filter((f) => f.disp <= f.st.minimo_alerta);
  const movimientos = (movs.data as unknown as Mov[]) ?? [];

  return (
    <div className="space-y-6">
      <Titulo>Inventario</Titulo>

      {puedeMover && (
        <FormAccion accion={moverStock} boton="Registrar movimiento" className="tarjeta space-y-3 p-4">
          <h2 className="font-bold">Registrar entrada, salida o ajuste</h2>
          <div className="grid gap-2 sm:grid-cols-[1fr_150px_120px]">
            <input name="sku" list="skus" placeholder="SKU" className="campo font-mono uppercase" required aria-label="SKU" />
            <select name="tipo" className="campo" aria-label="Tipo">
              <option value="entrada">Entrada (compra / producción)</option>
              <option value="salida">Salida (merma / muestra)</option>
              <option value="devolucion">Devolución de cliente</option>
              <option value="ajuste">Ajuste por conteo (+/−)</option>
            </select>
            <input name="cantidad" type="number" required placeholder="Cantidad" className="campo" aria-label="Cantidad" />
          </div>
          <input name="motivo" required placeholder="Motivo (ej.: Ingreso contenedor 12/2026, conteo físico)" className="campo" />
          {u.rol === "gerente" && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="negativo" /> Autorizar que quede stock negativo (solo gerencia)</label>}
          <datalist id="skus">{filas.map((f) => <option key={f.id} value={f.sku}>{f.productos?.nombre} · {f.nombre}</option>)}</datalist>
        </FormAccion>
      )}

      <section>
        <form className="mb-3 flex flex-wrap items-center gap-2">
          <input name="q" defaultValue={q} placeholder="Buscar SKU" className="campo w-48 py-2" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="bajo" value="1" defaultChecked={bajo} /> Solo stock bajo</label>
          <button className="btn-borde py-2">Filtrar</button>
        </form>
        {error && <p className="text-alerta">{error.message}</p>}
        <div className="tarjeta overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-crema text-left text-xs uppercase text-tinta-suave">
              <tr><th className="p-3">SKU</th><th className="p-3 text-right">Físico</th><th className="p-3 text-right">Reservado</th><th className="p-3 text-right">Disponible</th><th className="p-3 text-right">Mínimo</th></tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.id} className={`border-t border-borde ${f.activa ? "" : "opacity-50"}`}>
                  <td className="p-3"><span className="font-mono font-semibold">{f.sku}</span><Demo si={f.es_demo} /><span className="block text-xs text-tinta-suave">{f.productos?.nombre} · {f.nombre}</span></td>
                  <td className="p-3 text-right tabular-nums">{f.st.fisico}</td>
                  <td className="p-3 text-right tabular-nums">{f.st.reservado}</td>
                  <td className={`p-3 text-right font-semibold tabular-nums ${f.disp <= 0 ? "text-alerta" : f.disp <= f.st.minimo_alerta ? "text-amber-700" : ""}`}>{f.disp}</td>
                  <td className="p-3 text-right">
                    {puedeMover && f.stock.length ? (
                      <FormAccion accion={fijarMinimo} boton="OK" variante="borde" className="flex items-center justify-end gap-1">
                        <input type="hidden" name="variante" value={f.id} />
                        <input name="minimo" type="number" min="0" defaultValue={f.st.minimo_alerta} className="campo w-20 py-1 text-right" aria-label={`Mínimo ${f.sku}`} />
                      </FormAccion>
                    ) : <span className="tabular-nums">{f.st.minimo_alerta}</span>}
                  </td>
                </tr>
              ))}
              {!filas.length && <tr><td colSpan={5} className="p-6 text-center text-tinta-suave">Sin resultados.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {puedeMover && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Últimos movimientos</h2>
          <div className="tarjeta overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <tbody>
                {movimientos.map((m) => (
                  <tr key={m.id} className="border-t border-borde first:border-0">
                    <td className="p-3 text-tinta-suave">{fechaHora(m.created_at)}</td>
                    <td className="p-3 font-mono">{m.variantes?.sku}</td>
                    <td className="p-3">{NOMBRE_MOV[m.tipo] ?? m.tipo}{m.pedidos ? ` · ${m.pedidos.numero}` : ""}</td>
                    <td className="p-3 text-right tabular-nums">{m.delta_fisico ? (m.delta_fisico > 0 ? "+" : "") + m.delta_fisico : m.delta_reservado ? `res. ${m.delta_reservado > 0 ? "+" : ""}${m.delta_reservado}` : "0"}</td>
                    <td className="p-3 text-right tabular-nums text-tinta-suave">→ {m.fisico_resultante}</td>
                    <td className="p-3 text-tinta-suave">{m.motivo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
