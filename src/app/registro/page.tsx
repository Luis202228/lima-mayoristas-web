import type { Metadata } from "next";
import Link from "next/link";
import { FormRegistro } from "./form";

export const metadata: Metadata = { title: "Registro de cliente mayorista" };

export default async function Registro({ searchParams }: PageProps<"/registro">) {
  const { siguiente } = await searchParams;
  const destino = typeof siguiente === "string" ? siguiente : "/cuenta";
  return (
    <div className="contenedor max-w-2xl py-12">
      <h1 className="text-2xl font-bold">Registro de cliente mayorista</h1>
      <p className="mt-1 text-sm text-tinta-suave">Toma 1 minuto. Con tu cuenta envías pedidos, ves su estado y repites compras.</p>
      <FormRegistro siguiente={destino} />
      <p className="mt-6 text-sm">¿Ya tienes cuenta? <Link href={`/ingresar?siguiente=${encodeURIComponent(destino)}`} className="font-semibold underline">Ingresa</Link></p>
    </div>
  );
}
