import "server-only";
import { cache } from "react";
import { crearClienteServidor } from "./supabase/servidor";
import type { Categoria, Disponibilidad, Marca, Perfil, Producto, ProductoResumen } from "./tipos";

const CAMPOS_RESUMEN = `
  id, nombre, slug, es_nuevo, destacado,
  marcas ( nombre, slug ),
  categorias!inner ( nombre, slug ),
  imagenes ( id, url, alt, orden, variante_id ),
  variantes ( id, sku, nombre, atributos, minimo_compra, multiplo, preventa, orden,
              escalas_precio ( cantidad_min, precio, lista_id ) )
`;

/** Lista de precios del usuario actual (general para visitantes). */
export const listaActual = cache(async (): Promise<string | null> => {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.rpc("lista_precio_actual");
  return (data as string | null) ?? null;
});

function limpiar<T extends ProductoResumen>(p: T, lista: string | null): T {
  const variantes = [...(p.variantes ?? [])]
    .sort((a, b) => ((a as { orden?: number }).orden ?? 0) - ((b as { orden?: number }).orden ?? 0))
    .map((v) => {
      const propias = v.escalas_precio.filter((e) => e.lista_id === lista);
      // Si la lista del cliente no tiene precio para esta variante, se muestran las escalas generales
      const escalas = (propias.length ? propias : v.escalas_precio)
        .map((e) => ({ cantidad_min: e.cantidad_min, precio: Number(e.precio) }))
        .sort((a, b) => a.cantidad_min - b.cantidad_min);
      return { ...v, escalas_precio: escalas };
    });
  return { ...p, variantes, imagenes: [...(p.imagenes ?? [])].sort((a, b) => a.orden - b.orden) };
}

export type FiltrosCatalogo = {
  q?: string;
  categoria?: string;
  marca?: string;
  orden?: string;
  nuevos?: boolean;
  destacados?: boolean;
  limite?: number;
};

export async function buscarProductos(f: FiltrosCatalogo = {}): Promise<ProductoResumen[]> {
  const supabase = await crearClienteServidor();
  let consulta = supabase.from("productos").select(CAMPOS_RESUMEN).eq("estado", "publicado");
  if (f.categoria) consulta = consulta.eq("categorias.slug", f.categoria);
  if (f.marca) consulta = consulta.eq("marca_id", (await marcaPorSlug(f.marca))?.id ?? "00000000-0000-0000-0000-000000000000");
  if (f.nuevos) consulta = consulta.eq("es_nuevo", true);
  if (f.destacados) consulta = consulta.eq("destacado", true);
  if (f.q) {
    const q = f.q.replace(/[%,()]/g, " ").trim();
    consulta = consulta.or(`nombre.ilike.%${q}%,descripcion.ilike.%${q}%`);
  }
  consulta = f.orden === "nombre" ? consulta.order("nombre") : consulta.order("destacado", { ascending: false }).order("created_at", { ascending: false });
  if (f.limite) consulta = consulta.limit(f.limite);

  const [{ data, error }, lista] = await Promise.all([consulta, listaActual()]);
  if (error) throw new Error(error.message);
  let productos = (data as unknown as ProductoResumen[]).map((p) => limpiar(p, lista)).filter((p) => p.variantes.length);

  if (f.orden === "precio-asc" || f.orden === "precio-desc") {
    const minimo = (p: ProductoResumen) => Math.min(...p.variantes.flatMap((v) => v.escalas_precio.map((e) => e.precio)));
    productos = productos.sort((a, b) => (f.orden === "precio-asc" ? minimo(a) - minimo(b) : minimo(b) - minimo(a)));
  }
  return productos;
}

export async function productoPorSlug(slug: string): Promise<Producto | null> {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("productos")
    .select(`${CAMPOS_RESUMEN}, descripcion, beneficios, composicion, cuidados, contenido_paquete, tiempo_despacho, video_url`)
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return limpiar(data as unknown as Producto, await listaActual());
}

export async function disponibilidad(ids: string[]): Promise<Record<string, Disponibilidad>> {
  if (!ids.length) return {};
  const supabase = await crearClienteServidor();
  const { data } = await supabase.rpc("disponibilidad", { p_variantes: ids });
  return Object.fromEntries(((data as Disponibilidad[]) ?? []).map((d) => [d.variante_id, d]));
}

export const categorias = cache(async (): Promise<Categoria[]> => {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("categorias").select("id, nombre, slug, descripcion, imagen_url").eq("activa", true).order("orden");
  return (data as Categoria[]) ?? [];
});

export const marcas = cache(async (): Promise<Marca[]> => {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("marcas").select("id, nombre, slug").eq("activa", true).order("orden");
  return (data as Marca[]) ?? [];
});

async function marcaPorSlug(slug: string) {
  return (await marcas()).find((m) => m.slug === slug) ?? null;
}

/** Usuario con sesión y su perfil (null si es visitante). */
export const usuarioActual = cache(async (): Promise<{ id: string; email: string | null; perfil: Perfil | null } | null> => {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const { data: perfil } = await supabase.from("perfiles").select("id, nombre, celular, rol, empresa_id").eq("id", claims.sub).maybeSingle();
  return { id: claims.sub, email: (claims.email as string) ?? null, perfil: (perfil as Perfil) ?? null };
});
