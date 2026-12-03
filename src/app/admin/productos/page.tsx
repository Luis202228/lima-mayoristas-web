import Link from "next/link";
import { exigirPersonal } from "@/lib/personal";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { Demo, Titulo } from "../componentes";

export const metadata = { title: "Productos" };

type Fila = {
  id: string; nombre: string; slug: string; estado: string; es_demo: boolean; destacado: boolean; es_nuevo: boolean;
  categorias: { nombre: string } | null; marcas: { nombre: string } | null;
  imagenes: { url: string }[]; variantes: { id: string; activa: boolean; stock: { fisico: number; reservado: number }[] }[];
};

const ESTADOS: Record<string, string> = { publicado: "Publicado", borrador: "Borrador", archivado: "Archivado" };

export default async function Productos({ searchParams }: PageProps<"/admin/productos">) {
  const u = await exigirPersonal(["vendedor", "admin", "gerente"]);
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const estado = typeof sp.estado === "string" ? sp.estado : "";
  const s = await crearClienteServidor();
  let c = s.from("productos")
    .select("id, nombre, slug, estado, es_demo, destacado, es_nuevo, categorias ( nombre ), marcas ( nombre ), imagenes ( url ), variantes ( id, activa, stock ( fisico, reservado ) )")
    .order("created_at", { ascending: false });
  if (q) c = c.ilike("nombre", `%${q.replace(/[%,]/g, "")}%`);
  if (estado) c = c.eq("estado", estado);
  const { data, error } = await c;
  const filas = (data as unknown as Fila[]) ?? [];

  return (
    <div>
      <Titulo accion={u.veFinanzas ? <Link href="/admin/productos/nuevo" className="btn-primario py-2">+ Nuevo producto</Link> : undefined}>Productos</Titulo>
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Buscar por nombre" className="campo w-56 py-2" />
        <select name="estado" defaultValue={estado} className="campo w-auto py-2">
          <option value="">Todos</option>
          {Object.entries(ESTADOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn-borde py-2">Filtrar</button>
      </form>
      {error && <p className="text-alerta">{error.message}</p>}
      <div className="tarjeta overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-crema text-left text-xs uppercase text-tinta-suave">
            <tr><th className="p-3">Producto</th><th className="p-3">Categoría</th><th className="p-3">Estado</th><th className="p-3 text-right">Variantes</th><th className="p-3 text-right">Disponible</th></tr>
          </thead>
          <tbody>
            {filas.map((p) => {
              const disp = p.variantes.reduce((a, v) => a + v.stock.reduce((b, st) => b + st.fisico - st.reservado, 0), 0);
              return (
                <tr key={p.id} className="border-t border-borde hover:bg-crema/50">
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      {p.imagenes[0] ? <img src={p.imagenes[0].url} alt="" className="h-10 w-10 rounded object-cover" /> : <div className="h-10 w-10 rounded bg-crema" />}
                      <div><Link href={`/admin/productos/${p.id}`} className="font-semibold text-marca-osc">{p.nombre}</Link><Demo si={p.es_demo} />
                        <span className="block text-xs text-tinta-suave">{p.marcas?.nombre}{p.destacado ? " · destacado" : ""}{p.es_nuevo ? " · nuevo" : ""}</span></div>
                    </div>
                  </td>
                  <td className="p-3">{p.categorias?.nombre ?? "—"}</td>
                  <td className="p-3">{ESTADOS[p.estado]}</td>
                  <td className="p-3 text-right tabular-nums">{p.variantes.filter((v) => v.activa).length}/{p.variantes.length}</td>
                  <td className={`p-3 text-right tabular-nums ${disp <= 0 ? "text-alerta" : ""}`}>{disp}</td>
                </tr>
              );
            })}
            {!filas.length && <tr><td colSpan={5} className="p-6 text-center text-tinta-suave">No hay productos.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
