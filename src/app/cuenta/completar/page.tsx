import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/datos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { FormCompletar } from "./form";

export const metadata: Metadata = { title: "Completa tus datos", robots: { index: false } };

export default async function Completar({ searchParams }: PageProps<"/cuenta/completar">) {
  const usuario = await usuarioActual();
  if (!usuario) redirect("/ingresar?siguiente=/cuenta/completar");
  const { siguiente, error } = await searchParams;
  if (usuario.perfil?.empresa_id) redirect(typeof siguiente === "string" ? siguiente : "/cuenta");
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getUser();
  const meta = (data.user?.user_metadata ?? {}) as Record<string, string>;
  return (
    <div className="contenedor max-w-2xl py-12">
      <h1 className="text-2xl font-bold">Completa los datos de tu negocio</h1>
      <p className="mt-1 text-sm text-tinta-suave">Los necesitamos para preparar tus pedidos y comprobantes.</p>
      <FormCompletar meta={meta} siguiente={typeof siguiente === "string" ? siguiente : "/cuenta"} errorInicial={typeof error === "string" ? error : undefined} />
    </div>
  );
}
