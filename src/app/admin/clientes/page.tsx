import { exigirPersonal } from "@/lib/personal";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { fechaHora } from "@/lib/formato";
import { Demo, Titulo } from "../componentes";
import { FormAccion } from "../ui";
import { actualizarEmpresa, cambiarRol } from "../acciones";

export const metadata = { title: "Clientes" };

type Empresa = {
  id: string; tipo_documento: string; numero_documento: string; razon_social: string; nombre_comercial: string | null; telefono: string | null;
  categoria_comercial: string; es_demo: boolean; created_at: string;
  perfiles: { nombre: string; celular: string | null }[]; pedidos: { id: string }[];
};
type Usuario = { id: string; nombre: string; celular: string | null; rol: string; activo: boolean; created_at: string; empresas: { razon_social: string } | null };

const ROLES: Record<string, string> = { cliente: "Cliente", distribuidor: "Distribuidor", vendedor: "Vendedor", almacen: "Almacén", produccion: "Producción", admin: "Administración", gerente: "Gerencia" };

export default async function Clientes({ searchParams }: PageProps<"/admin/clientes">) {
  const u = await exigirPersonal(["vendedor", "admin", "gerente"]);
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().replace(/[%,()]/g, "") : "";
  const s = await crearClienteServidor();
  let c = s.from("empresas").select("id, tipo_documento, numero_documento, razon_social, nombre_comercial, telefono, categoria_comercial, es_demo, created_at, perfiles!perfiles_empresa_id_fkey ( nombre, celular ), pedidos ( id )")
    .order("created_at", { ascending: false }).limit(300);
  if (q) c = c.or(`razon_social.ilike.%${q}%,numero_documento.ilike.%${q}%,nombre_comercial.ilike.%${q}%`);
  const [{ data: emp, error }, { data: usu }] = await Promise.all([
    c,
    u.veFinanzas ? s.from("perfiles").select("id, nombre, celular, rol, activo, created_at, empresas!perfiles_empresa_id_fkey ( razon_social )").order("created_at", { ascending: false }).limit(300) : Promise.resolve({ data: [] }),
  ]);
  const empresas = (emp as unknown as Empresa[]) ?? [];
  const usuarios = (usu as unknown as Usuario[]) ?? [];
  const rolesAsignables = u.rol === "gerente" ? Object.keys(ROLES) : Object.keys(ROLES).filter((r) => r !== "admin" && r !== "gerente");

  return (
    <div className="space-y-8">
      <section>
        <Titulo>Clientes</Titulo>
        <form className="mb-3 flex gap-2">
          <input name="q" defaultValue={q} placeholder="Nombre, RUC o DNI" className="campo w-64 py-2" />
          <button className="btn-borde py-2">Buscar</button>
        </form>
        {error && <p className="text-alerta">{error.message}</p>}
        <div className="tarjeta overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-crema text-left text-xs uppercase text-tinta-suave">
              <tr><th className="p-3">Cliente</th><th className="p-3">Contacto</th><th className="p-3 text-right">Pedidos</th><th className="p-3">Categoría y lista de precios</th></tr>
            </thead>
            <tbody>
              {empresas.map((e) => (
                <tr key={e.id} className="border-t border-borde">
                  <td className="p-3"><span className="font-semibold">{e.razon_social}</span><Demo si={e.es_demo} /><span className="block text-xs text-tinta-suave">{e.tipo_documento} {e.numero_documento} · desde {fechaHora(e.created_at)}</span></td>
                  <td className="p-3">{e.perfiles[0]?.nombre ?? "—"}<span className="block text-xs text-tinta-suave">{e.perfiles[0]?.celular ?? e.telefono ?? ""}</span></td>
                  <td className="p-3 text-right tabular-nums">{e.pedidos.length}</td>
                  <td className="p-3">
                    <FormAccion accion={actualizarEmpresa} boton="Guardar" variante="borde" className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="empresa" value={e.id} />
                      <select name="categoria" defaultValue={e.categoria_comercial} className="campo w-auto py-1.5" aria-label={`Categoría de ${e.razon_social}`}>
                        <option value="mayorista">Mayorista (precios generales)</option>
                        <option value="distribuidor">Distribuidor (precios de distribuidor)</option>
                      </select>
                    </FormAccion>
                  </td>
                </tr>
              ))}
              {!empresas.length && <tr><td colSpan={4} className="p-6 text-center text-tinta-suave">Aún no hay clientes registrados.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {u.veFinanzas && (
        <section>
          <h2 className="mb-1 text-lg font-bold">Usuarios y roles</h2>
          <p className="mb-3 text-sm text-tinta-suave">Para dar acceso al panel a alguien del equipo: que se registre en la web y aquí le cambias el rol. Solo gerencia asigna Administración o Gerencia.</p>
          <div className="tarjeta overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <tbody>
                {usuarios.map((x) => (
                  <tr key={x.id} className="border-t border-borde first:border-0">
                    <td className="p-3"><span className="font-semibold">{x.nombre || "(sin nombre)"}</span><span className="block text-xs text-tinta-suave">{x.empresas?.razon_social ?? ""} {x.celular ?? ""}</span></td>
                    <td className="p-3">
                      {x.id === u.id ? <span className="text-tinta-suave">{ROLES[x.rol]} (tú)</span> : (
                        <FormAccion accion={cambiarRol} boton="Guardar" variante="borde" className="flex flex-wrap items-center gap-2">
                          <input type="hidden" name="perfil" value={x.id} />
                          <select name="rol" defaultValue={x.rol} className="campo w-auto py-1.5" aria-label={`Rol de ${x.nombre}`} disabled={!rolesAsignables.includes(x.rol)}>
                            {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k} disabled={!rolesAsignables.includes(k)}>{v}</option>)}
                          </select>
                          <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="activo" defaultChecked={x.activo} /> Activo</label>
                        </FormAccion>
                      )}
                    </td>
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
