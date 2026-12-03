import type { Metadata } from "next";
import Link from "next/link";
import { FormIngresar } from "./form";

export const metadata: Metadata = { title: "Ingresar", robots: { index: false } };

export default async function Ingresar({ searchParams }: PageProps<"/ingresar">) {
  const { siguiente } = await searchParams;
  const destino = typeof siguiente === "string" ? siguiente : "/cuenta";
  return (
    <div className="contenedor max-w-md py-12">
      <h1 className="text-2xl font-bold">Ingresar</h1>
      <p className="mt-1 text-sm text-tinta-suave">Accede a tus precios, tus pedidos y repite compras en un clic.</p>
      <FormIngresar siguiente={destino} />
      <p className="mt-6 text-sm">
        ¿Primera vez? <Link href={`/registro?siguiente=${encodeURIComponent(destino)}`} className="font-semibold underline">Regístrate como cliente mayorista</Link>
      </p>
    </div>
  );
}
