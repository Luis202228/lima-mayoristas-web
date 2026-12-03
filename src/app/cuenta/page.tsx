import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/datos";
import { S, fechaHora, nombreEstado } from "@/lib/formato";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { salir } from "../ingresar/acciones";

export const metadata: Metadata = { title: "Mi cuenta", robots: { index: false } };

export default async function Cuenta() {
  const usuario = await usuarioActual();
  if (!usuario) redirect("/ingresar?siguiente=/cuenta");
  if (!usuario.perfil?.empresa_id) redirect("/cuenta/completar");

  const supabase = await crearClienteServidor();
  const [{ data: empresa }, { data: pedidos }] = await Promise.all([
    supabase.from("empresas").select("razon_social, nombre_comercial, tipo_documento, numero_documento, categoria_comercial").eq("id", usuario.perfil.empresa_id).single(),
    supabase.from("pedidos").select("id, numero, estado, total, created_at, canal").order("created_at", { ascending: false }).limit(50),
  ]);

  return (
    <div className="contenedor py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Hola, {usuario.perfil.nombre.split(" ")[0] || "cliente"}</h1>
          {empresa && (
            <p className="text-sm text-tinta-suave">
              {empresa.nombre_comercial || empresa.razon_social} · {empresa.tipo_documento} {empresa.numero_documento} · Cliente {empresa.categoria_comercial}
            </p>
          )}
        </div>
        <form action={salir}><button className="btn-borde">Cerrar sesión</button></form>
      </div>

      <h2 className="mt-8 text-lg font-bold">Mis pedidos</h2>
      {pedidos?.length ? (
        <div className="mt-3 overflow-x-auto rounded-lg border border-borde">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-crema text-left text-xs text-tinta-suave">
              <tr><th className="p-3">Pedido</th><th className="p-3">Fecha</th><th className="p-3">Estado</th><th className="p-3 text-right">Total</th><th className="p-3" /></tr>
            </thead>
            <tbody className="divide-y divide-borde">
              {pedidos.map((p) => (
                <tr key={p.id}>
                  <td className="p-3 font-semibold">{p.numero}</td>
                  <td className="p-3">{fechaHora(p.created_at)}</td>
                  <td className="p-3">{nombreEstado[p.estado]}</td>
                  <td className="p-3 text-right font-semibold">{S(p.total)}</td>
                  <td className="p-3 text-right"><Link href={`/cuenta/pedidos/${p.id}`} className="font-semibold underline">Ver</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="tarjeta mt-3 p-8 text-center">
          <p>Aún no tienes pedidos.</p>
          <Link href="/catalogo" className="btn-primario mt-4">Ver catálogo</Link>
        </div>
      )}
    </div>
  );
}
