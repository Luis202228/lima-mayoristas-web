import Link from "next/link";
import { exigirPersonal } from "@/lib/personal";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { Titulo } from "../../componentes";
import { FormProducto } from "../form-producto";

export const metadata = { title: "Nuevo producto" };

export default async function NuevoProducto() {
  await exigirPersonal(["admin", "gerente"]);
  const s = await crearClienteServidor();
  const [{ data: cats }, { data: marcas }] = await Promise.all([
    s.from("categorias").select("id, nombre").order("orden"),
    s.from("marcas").select("id, nombre").order("orden"),
  ]);
  return (
    <div>
      <Link href="/admin/productos" className="text-sm text-tinta-suave">← Productos</Link>
      <Titulo>Nuevo producto</Titulo>
      <p className="mb-4 text-sm text-tinta-suave">Primero crea el producto; después le agregas variantes (medida, color), precios por escala y fotos.</p>
      <FormProducto categorias={cats ?? []} marcas={marcas ?? []} />
    </div>
  );
}
