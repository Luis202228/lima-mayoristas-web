import Link from "next/link";
import { exigirPersonal } from "@/lib/personal";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { S, fechaHora, nombreCanal, nombreEstado } from "@/lib/formato";
import { Demo, EtiquetaEstado, Titulo } from "../componentes";

export const metadata = { title: "Pedidos" };

type Fila = {
  id: string; numero: string; estado: string; canal: string; total: number; created_at: string; es_demo: boolean;
  empresas: { razon_social: string; numero_documento: string } | null;
};

export default async function Pedidos({ searchParams }: PageProps<"/admin/pedidos">) {
  const u = await exigirPersonal(["vendedor", "almacen", "admin", "gerente"]);
  const sp = await searchParams;
  const estado = typeof sp.estado === "string" ? sp.estado : "";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const s = await crearClienteServidor();
  let c = s.from("pedidos").select("id, numero, estado, canal, total, created_at, es_demo, empresas ( razon_social, numero_documento )")
    .order("created_at", { ascending: false }).limit(200);
  if (estado === "por_despachar") c = c.in("estado", ["confirmado", "pagado", "en_preparacion"]);
  else if (estado) c = c.eq("estado", estado);
  if (q) c = c.ilike("numero", `%${q.replace(/[%,]/g, "")}%`);
  const { data, error } = await c;
  const filas = (data as unknown as Fila[]) ?? [];

  return (
    <div>
      <Titulo accion={u.rol !== "almacen" ? <Link href="/admin/pedidos/nuevo" className="btn-primario py-2">+ Nuevo pedido</Link> : undefined}>Pedidos</Titulo>
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="N.º de pedido (LM-000012)" className="campo w-56 py-2" />
        <select name="estado" defaultValue={estado} className="campo w-auto py-2">
          <option value="">Todos los estados</option>
          <option value="por_despachar">Por despachar</option>
          {Object.entries(nombreEstado).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn-borde py-2">Filtrar</button>
      </form>
      {error && <p className="text-alerta">{error.message}</p>}
      <div className="tarjeta overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-crema text-left text-xs uppercase text-tinta-suave">
            <tr><th className="p-3">Pedido</th><th className="p-3">Cliente</th><th className="p-3">Canal</th><th className="p-3">Estado</th><th className="p-3 text-right">Total</th></tr>
          </thead>
          <tbody>
            {filas.map((p) => (
              <tr key={p.id} className="border-t border-borde hover:bg-crema/50">
                <td className="p-3"><Link href={`/admin/pedidos/${p.id}`} className="font-semibold text-marca-osc">{p.numero}</Link><Demo si={p.es_demo} /><span className="block text-xs text-tinta-suave">{fechaHora(p.created_at)}</span></td>
                <td className="p-3">{p.empresas?.razon_social}<span className="block text-xs text-tinta-suave">{p.empresas?.numero_documento}</span></td>
                <td className="p-3">{nombreCanal[p.canal] ?? p.canal}</td>
                <td className="p-3"><EtiquetaEstado estado={p.estado} /></td>
                <td className="p-3 text-right font-semibold tabular-nums">{S(p.total)}</td>
              </tr>
            ))}
            {!filas.length && <tr><td colSpan={5} className="p-6 text-center text-tinta-suave">No hay pedidos con este filtro.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
