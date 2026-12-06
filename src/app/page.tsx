import { Render } from "@puckeditor/core";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { config, INICIO_PREDETERMINADO, type PaginaDatos } from "@/editor/config";
import { datosTienda } from "@/editor/datos";

// La página de inicio se arma en el editor visual (Panel → Editar tienda)
export default async function Inicio() {
  const s = await crearClienteServidor();
  const [{ data: publicado }, metadata] = await Promise.all([
    s.rpc("pagina_publicada", { p_slug: "inicio" }),
    datosTienda(),
  ]);
  const datos = (publicado as PaginaDatos | null) ?? INICIO_PREDETERMINADO;
  return <Render config={config} data={datos} metadata={metadata} />;
}
