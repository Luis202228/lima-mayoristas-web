import "server-only";
import { buscarProductos, categorias } from "@/lib/datos";
import type { DatosTienda } from "./config";

/** Productos y categorías que usan los bloques (con los precios del usuario actual). */
export async function datosTienda(): Promise<DatosTienda> {
  const [productos, cats] = await Promise.all([buscarProductos({}), categorias()]);
  return { productos, categorias: cats };
}
