export type Escala = { cantidad_min: number; precio: number; lista_id?: string };

export type Variante = {
  id: string;
  sku: string;
  nombre: string;
  atributos: Record<string, string>;
  minimo_compra: number;
  multiplo: number;
  preventa: boolean;
  escalas_precio: Escala[];
};

export type Imagen = { id: string; url: string; alt: string | null; orden: number; variante_id: string | null };

export type ProductoResumen = {
  id: string;
  nombre: string;
  slug: string;
  es_nuevo: boolean;
  destacado: boolean;
  marcas: { nombre: string; slug: string } | null;
  categorias: { nombre: string; slug: string } | null;
  imagenes: Imagen[];
  variantes: Variante[];
};

export type Producto = ProductoResumen & {
  descripcion: string | null;
  beneficios: string[];
  composicion: string | null;
  cuidados: string | null;
  contenido_paquete: string | null;
  tiempo_despacho: string | null;
  video_url: string | null;
};

export type Disponibilidad = { variante_id: string; estado: "en_stock" | "pocas" | "agotado" | "preventa"; disponible: number | null };

export type Categoria = { id: string; nombre: string; slug: string; descripcion: string | null; imagen_url: string | null };
export type Marca = { id: string; nombre: string; slug: string };

export type Perfil = {
  id: string;
  nombre: string;
  celular: string | null;
  rol: "cliente" | "distribuidor" | "vendedor" | "almacen" | "produccion" | "admin" | "gerente";
  empresa_id: string | null;
};

export const ROLES_PERSONAL = ["vendedor", "almacen", "produccion", "admin", "gerente"] as const;
