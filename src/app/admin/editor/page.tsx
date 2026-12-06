import { exigirPersonal } from "@/lib/personal";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { INICIO_PREDETERMINADO, type PaginaDatos } from "@/editor/config";
import { datosTienda } from "@/editor/datos";
import { EditorVisual } from "./editor";

export const metadata = { title: "Editar tienda" };

export default async function PaginaEditor() {
  await exigirPersonal(["admin", "gerente"]);
  const s = await crearClienteServidor();
  const [{ data: pagina }, { data: versiones }, datos] = await Promise.all([
    s.from("paginas").select("borrador, publicado, borrador_actualizado_en, publicado_en").eq("slug", "inicio").single(),
    s.from("paginas_versiones").select("id, created_at, perfiles ( nombre )").eq("slug", "inicio").order("id", { ascending: false }).limit(15),
    datosTienda(),
  ]);
  const inicial = (pagina?.borrador ?? pagina?.publicado ?? INICIO_PREDETERMINADO) as PaginaDatos;
  const hayCambiosSinPublicar = !!pagina?.borrador && JSON.stringify(pagina.borrador) !== JSON.stringify(pagina.publicado);
  return (
    <EditorVisual
      inicial={inicial}
      metadata={datos}
      publicadoEn={pagina?.publicado_en ?? null}
      cambiosPendientes={hayCambiosSinPublicar}
      versiones={((versiones ?? []) as unknown as { id: number; created_at: string; perfiles: { nombre: string } | null }[]).map((v) => ({ id: v.id, fecha: v.created_at, autor: v.perfiles?.nombre ?? "" }))}
    />
  );
}
