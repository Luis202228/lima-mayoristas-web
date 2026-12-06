// Bloques que se pueden arrastrar en el editor visual. Se usan en el editor y en la tienda.
import type { Config, Data, Slot } from "@puckeditor/core";
import Link from "next/link";
import { enlaceWhatsApp } from "@/lib/sitio";
import type { Categoria, ProductoResumen } from "@/lib/tipos";
import { TarjetaProducto } from "@/components/tarjeta-producto";
import { IconoCamion, IconoCapas, IconoEtiqueta, IconoFabrica, IconoWhatsApp } from "@/components/iconos";
import { CampoImagen } from "./campo-imagen";

export type DatosTienda = { productos: ProductoResumen[]; categorias: Categoria[] };
export type PaginaDatos = Data;

const datosDe = (m: unknown): DatosTienda => ({ productos: [], categorias: [], ...(m as Partial<DatosTienda>) });

// ---------- Opciones compartidas ----------
const FONDOS = [
  { label: "Blanco", value: "blanco" },
  { label: "Crema", value: "crema" },
  { label: "Verde (marca)", value: "marca" },
  { label: "Oscuro", value: "oscuro" },
];
const claseFondo: Record<string, string> = {
  blanco: "bg-white text-tinta",
  crema: "bg-crema text-tinta",
  marca: "bg-marca text-white",
  oscuro: "bg-tinta text-white",
};
const esOscuro = (f: string) => f === "marca" || f === "oscuro";
const ESPACIO = [
  { label: "Poco", value: "py-6" },
  { label: "Normal", value: "py-12" },
  { label: "Mucho", value: "py-20" },
];
const campoImagen = (label: string) => ({ type: "custom" as const, label, render: CampoImagen });

function Boton({ texto, enlace, estilo, oscuro }: { texto: string; enlace: string; estilo: "primario" | "borde"; oscuro?: boolean }) {
  if (!texto) return null;
  const clase = estilo === "primario"
    ? oscuro ? "btn bg-white text-tinta hover:bg-crema" : "btn-primario"
    : oscuro ? "btn border border-white/60 text-white hover:bg-white/10" : "btn-borde";
  if (enlace === "whatsapp") {
    return <a href={enlaceWhatsApp("Hola Lima Mayoristas, quiero comprar por mayor.")} target="_blank" rel="noopener" className="btn-whatsapp"><IconoWhatsApp /> {texto}</a>;
  }
  return <Link href={enlace || "/catalogo"} className={clase}>{texto}</Link>;
}
const camposBoton = {
  texto: { type: "text" as const, label: "Texto del botón (vacío = sin botón)" },
  enlace: {
    type: "select" as const, label: "Lleva a",
    options: [
      { label: "Catálogo", value: "/catalogo" },
      { label: "Ventas por mayor", value: "/ventas-por-mayor" },
      { label: "Registro de cliente", value: "/registro" },
      { label: "WhatsApp", value: "whatsapp" },
      { label: "Envíos y pagos", value: "/envios" },
      { label: "Nosotros", value: "/nosotros" },
      { label: "Contacto", value: "/contacto" },
    ],
  },
};

const ICONOS: Record<string, React.ReactNode> = {
  camion: <IconoCamion />, fabrica: <IconoFabrica />, capas: <IconoCapas />, etiqueta: <IconoEtiqueta />, whatsapp: <IconoWhatsApp className="size-7" />,
};

// ---------- Tipos de cada bloque ----------
type Boton = { texto: string; enlace: string };
type Props = {
  Portada: { antetitulo: string; titulo: string; texto: string; boton1: Boton; boton2: Boton; imagen: string; ventajas: { titulo: string; texto: string }[]; fondo: string };
  Beneficios: { items: { icono: string; titulo: string; texto: string }[]; fondo: string };
  Categorias: { titulo: string; cantidad: number };
  Productos: { titulo: string; fuente: string; categoria: string; elegidos: { producto: string }[]; cantidad: number; columnas: string; fondo: string };
  Pasos: { titulo: string; pasos: { titulo: string; texto: string }[]; fondo: string };
  Llamado: { titulo: string; texto: string; boton1: Boton; boton2: Boton; fondo: string };
  ImagenTexto: { imagen: string; titulo: string; texto: string; boton1: Boton; lado: string; fondo: string };
  Imagen: { imagen: string; alt: string; enlace: string; ancho: string };
  Texto: { titulo: string; texto: string; alineacion: string; fondo: string; espacio: string };
  Columnas: { izquierda: Slot; derecha: Slot; proporcion: string };
  Espacio: { alto: number };
};

export const config: Config<Props> = {
  categories: {
    portada: { title: "Portada y textos", components: ["Portada", "Texto", "ImagenTexto", "Imagen", "Llamado"] },
    tienda: { title: "Productos", components: ["Productos", "Categorias"] },
    confianza: { title: "Confianza", components: ["Beneficios", "Pasos"] },
    diseno: { title: "Diseño", components: ["Columnas", "Espacio"] },
  },
  components: {
    Portada: {
      label: "Portada grande",
      fields: {
        antetitulo: { type: "text", label: "Texto pequeño arriba" },
        titulo: { type: "textarea", label: "Título" },
        texto: { type: "textarea", label: "Texto" },
        boton1: { type: "object", label: "Botón principal", objectFields: camposBoton },
        boton2: { type: "object", label: "Botón secundario", objectFields: camposBoton },
        imagen: campoImagen("Foto (opcional; si no hay, se muestran las ventajas)"),
        ventajas: {
          type: "array", label: "Ventajas (arrastra para ordenar)",
          arrayFields: { titulo: { type: "text", label: "Título" }, texto: { type: "textarea", label: "Texto" } },
          defaultItemProps: { titulo: "Nueva ventaja", texto: "" },
          getItemSummary: (i) => i.titulo || "Ventaja",
        },
        fondo: { type: "select", label: "Color de fondo", options: FONDOS },
      },
      defaultProps: {
        antetitulo: "Fabricantes e importadores · Lima, Perú",
        titulo: "Ropa de cama al por mayor, directo de fábrica",
        texto: "Cobertores, sábanas, edredones y almohadas con precios por volumen para tiendas, distribuidores y emprendedores de todo el Perú.",
        boton1: { texto: "Ver catálogo", enlace: "/catalogo" },
        boton2: { texto: "Quiero comprar por mayor", enlace: "/ventas-por-mayor" },
        imagen: "",
        ventajas: [
          { titulo: "Fabricación propia", texto: "Controlamos la calidad desde el taller hasta tu tienda." },
          { titulo: "Precios por volumen", texto: "Mientras más unidades, mejor precio, calculado al instante." },
          { titulo: "Stock real", texto: "Ves la disponibilidad antes de pedir." },
          { titulo: "Envíos nacionales", texto: "Despacho por agencia y delivery en Lima." },
        ],
        fondo: "crema",
      },
      render: ({ antetitulo, titulo, texto, boton1, boton2, imagen, ventajas, fondo }) => {
        const osc = esOscuro(fondo);
        return (
          <section className={`border-b border-borde ${claseFondo[fondo]}`}>
            <div className="contenedor grid items-center gap-10 py-14 md:grid-cols-2 md:py-20">
              <div>
                {antetitulo && <p className={`text-xs font-bold uppercase tracking-widest ${osc ? "text-white/80" : "text-marca"}`}>{antetitulo}</p>}
                <h1 className="mt-3 whitespace-pre-line text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">{titulo}</h1>
                {texto && <p className={`mt-4 max-w-lg whitespace-pre-line text-base sm:text-lg ${osc ? "text-white/80" : "text-tinta-suave"}`}>{texto}</p>}
                <div className="mt-7 flex flex-wrap gap-3">
                  <Boton {...boton1} estilo="primario" oscuro={osc} />
                  <Boton {...boton2} estilo="borde" oscuro={osc} />
                </div>
              </div>
              {imagen ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imagen} alt="" className="aspect-[4/3] w-full rounded-lg object-cover" />
              ) : (
                <ul className="grid grid-cols-2 gap-3 text-sm">
                  {ventajas.map((x, i) => (
                    <li key={i} className="tarjeta p-4 text-tinta">
                      <p className="font-semibold">{x.titulo}</p>
                      <p className="mt-1 text-tinta-suave">{x.texto}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        );
      },
    },

    Beneficios: {
      label: "Franja de beneficios",
      fields: {
        items: {
          type: "array", label: "Beneficios (arrastra para ordenar)",
          arrayFields: {
            icono: { type: "select", label: "Ícono", options: [
              { label: "Camión", value: "camion" }, { label: "Fábrica", value: "fabrica" }, { label: "Capas", value: "capas" },
              { label: "Etiqueta", value: "etiqueta" }, { label: "WhatsApp", value: "whatsapp" }] },
            titulo: { type: "text", label: "Título" },
            texto: { type: "text", label: "Texto" },
          },
          defaultItemProps: { icono: "camion", titulo: "Nuevo beneficio", texto: "" },
          getItemSummary: (i) => i.titulo || "Beneficio",
        },
        fondo: { type: "select", label: "Color de fondo", options: FONDOS },
      },
      defaultProps: {
        items: [
          { icono: "camion", titulo: "Envíos rápidos", texto: "A todo el Perú" },
          { icono: "fabrica", titulo: "Directo de fábrica", texto: "Sin intermediarios" },
          { icono: "capas", titulo: "Variedad", texto: "Novedades cada temporada" },
          { icono: "etiqueta", titulo: "Mejor precio", texto: "Escalas por volumen" },
        ],
        fondo: "blanco",
      },
      render: ({ items, fondo }) => {
        const osc = esOscuro(fondo);
        return (
          <section className={`border-b border-borde ${claseFondo[fondo]}`}>
            <div className="contenedor grid grid-cols-2 gap-6 py-8 text-sm md:grid-cols-4">
              {items.map((x, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className={osc ? "text-white" : "text-marca"}>{ICONOS[x.icono]}</span>
                  <div><p className="font-semibold">{x.titulo}</p><p className={osc ? "text-white/75" : "text-tinta-suave"}>{x.texto}</p></div>
                </div>
              ))}
            </div>
          </section>
        );
      },
    },

    Categorias: {
      label: "Categorías",
      fields: {
        titulo: { type: "text", label: "Título" },
        cantidad: { type: "number", label: "Cuántas mostrar", min: 1, max: 24 },
      },
      defaultProps: { titulo: "Categorías", cantidad: 6 },
      render: ({ titulo, cantidad, puck }) => {
        const cats = datosDe(puck.metadata).categorias.slice(0, cantidad);
        return (
          <section className="contenedor py-14">
            <div className="flex items-end justify-between gap-4">
              <h2 className="text-2xl font-bold">{titulo}</h2>
              <Link href="/catalogo" className="text-sm font-semibold underline">Ver todo</Link>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {cats.map((c) => (
                <Link key={c.id} href={`/catalogo?categoria=${c.slug}`} className="tarjeta flex min-h-24 flex-col justify-end p-4 transition-colors hover:border-tinta">
                  <span className="text-sm font-semibold leading-snug">{c.nombre}</span>
                </Link>
              ))}
            </div>
          </section>
        );
      },
    },

    Productos: {
      label: "Fila de productos",
      fields: {
        titulo: { type: "text", label: "Título" },
        fuente: { type: "radio", label: "¿Qué productos?", options: [
          { label: "Destacados", value: "destacados" }, { label: "Nuevos", value: "nuevos" },
          { label: "De una categoría", value: "categoria" }, { label: "Los elijo yo", value: "elegidos" }] },
        categoria: { type: "select", label: "Categoría", options: [] },
        elegidos: { type: "array", label: "Productos (arrastra para ordenar)", arrayFields: { producto: { type: "select", label: "Producto", options: [] } } },
        cantidad: { type: "number", label: "Máximo de productos", min: 1, max: 24 },
        columnas: { type: "radio", label: "Por fila en computadora", options: [{ label: "3", value: "3" }, { label: "4", value: "4" }] },
        fondo: { type: "select", label: "Color de fondo", options: FONDOS.slice(0, 2) },
      },
      // Muestra solo los campos que corresponden y llena las listas con los productos reales
      resolveFields: (data, { fields, metadata }) => {
        const d = datosDe(metadata);
        const f = { ...fields } as typeof fields;
        f.categoria = { type: "select", label: "Categoría", options: d.categorias.map((c) => ({ label: c.nombre, value: c.slug })) };
        f.elegidos = {
          type: "array", label: "Productos (arrastra para ordenar)",
          arrayFields: { producto: { type: "select", label: "Producto", options: [{ label: "Elige…", value: "" }, ...d.productos.map((p) => ({ label: p.nombre, value: p.slug }))] } },
          defaultItemProps: { producto: "" },
          getItemSummary: (i) => d.productos.find((p) => p.slug === i.producto)?.nombre ?? "Elige un producto",
        };
        const { categoria, elegidos, ...resto } = f;
        if (data.props.fuente === "categoria") return { ...resto, categoria } as typeof fields;
        if (data.props.fuente === "elegidos") return { ...resto, elegidos } as typeof fields;
        return resto as typeof fields;
      },
      defaultProps: { titulo: "Más pedidos por nuestros clientes", fuente: "destacados", categoria: "", elegidos: [], cantidad: 8, columnas: "4", fondo: "blanco" },
      render: ({ titulo, fuente, categoria, elegidos, cantidad, columnas, fondo, puck }) => {
        const { productos } = datosDe(puck.metadata);
        let lista: ProductoResumen[];
        if (fuente === "elegidos") lista = (elegidos ?? []).map((e) => productos.find((p) => p.slug === e.producto)).filter((p): p is ProductoResumen => !!p);
        else if (fuente === "nuevos") lista = productos.filter((p) => p.es_nuevo);
        else if (fuente === "categoria") lista = productos.filter((p) => p.categorias?.slug === categoria);
        else lista = productos.filter((p) => p.destacado);
        lista = lista.slice(0, cantidad);
        if (!lista.length) {
          return puck.isEditing
            ? <section className="contenedor py-10"><p className="rounded-lg border border-dashed border-borde p-6 text-center text-sm text-tinta-suave">“{titulo}”: no hay productos para mostrar con esta opción.</p></section>
            : <></>;
        }
        return (
          <section className={claseFondo[fondo]}>
            <div className="contenedor py-14">
              {titulo && <h2 className="text-2xl font-bold">{titulo}</h2>}
              <div className={`mt-6 grid grid-cols-2 gap-3 sm:gap-4 ${columnas === "3" ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
                {lista.map((p, i) => <TarjetaProducto key={p.id} producto={p} prioridad={i < 4} />)}
              </div>
            </div>
          </section>
        );
      },
    },

    Pasos: {
      label: "Pasos (cómo comprar)",
      fields: {
        titulo: { type: "text", label: "Título" },
        pasos: {
          type: "array", label: "Pasos (arrastra para ordenar)",
          arrayFields: { titulo: { type: "text", label: "Título" }, texto: { type: "textarea", label: "Texto" } },
          defaultItemProps: { titulo: "Nuevo paso", texto: "" },
          getItemSummary: (i, n) => `${(n ?? 0) + 1}. ${i.titulo}`,
        },
        fondo: { type: "select", label: "Color de fondo", options: FONDOS },
      },
      defaultProps: {
        titulo: "Cómo comprar por mayor",
        pasos: [
          { titulo: "Elige tus productos", texto: "Agrega medidas, colores y cantidades. El precio por volumen se calcula solo." },
          { titulo: "Envía tu pedido", texto: "Regístrate en 1 minuto y envíalo. Te llega un número de pedido." },
          { titulo: "Confirma y paga", texto: "Te confirmamos stock y envío por WhatsApp. Paga por transferencia, Yape o Plin." },
          { titulo: "Recibe tu mercadería", texto: "Delivery en Lima o envío por agencia a tu ciudad." },
        ],
        fondo: "crema",
      },
      render: ({ titulo, pasos, fondo }) => (
        <section className={`border-y border-borde ${claseFondo[fondo]}`}>
          <div className="contenedor py-14">
            <h2 className="text-2xl font-bold">{titulo}</h2>
            <ol className={`mt-6 grid gap-4 ${pasos.length >= 4 ? "md:grid-cols-4" : pasos.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
              {pasos.map((p, i) => (
                <li key={i} className="tarjeta p-5 text-tinta">
                  <span className="grid size-8 place-items-center rounded-full bg-tinta text-sm font-bold text-white">{i + 1}</span>
                  <p className="mt-3 font-semibold">{p.titulo}</p>
                  <p className="mt-1 text-sm text-tinta-suave">{p.texto}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ),
    },

    Llamado: {
      label: "Recuadro con botones",
      fields: {
        titulo: { type: "text", label: "Título" },
        texto: { type: "textarea", label: "Texto" },
        boton1: { type: "object", label: "Botón 1", objectFields: camposBoton },
        boton2: { type: "object", label: "Botón 2", objectFields: camposBoton },
        fondo: { type: "select", label: "Color", options: FONDOS },
      },
      defaultProps: {
        titulo: "¿Tienes una tienda o quieres revender?",
        texto: "Regístrate como cliente mayorista o escríbenos y te ayudamos a armar tu primer pedido.",
        boton1: { texto: "Registrarme", enlace: "/registro" },
        boton2: { texto: "WhatsApp", enlace: "whatsapp" },
        fondo: "oscuro",
      },
      render: ({ titulo, texto, boton1, boton2, fondo }) => {
        const osc = esOscuro(fondo);
        return (
          <section className="contenedor py-6">
            <div className={`flex flex-col items-start justify-between gap-6 rounded-lg p-8 md:flex-row md:items-center ${claseFondo[fondo]} ${osc ? "" : "border border-borde"}`}>
              <div>
                <h2 className="text-2xl font-bold">{titulo}</h2>
                {texto && <p className={`mt-2 whitespace-pre-line ${osc ? "text-white/75" : "text-tinta-suave"}`}>{texto}</p>}
              </div>
              <div className="flex flex-wrap gap-3">
                <Boton {...boton1} estilo="primario" oscuro={osc} />
                <Boton {...boton2} estilo="borde" oscuro={osc} />
              </div>
            </div>
          </section>
        );
      },
    },

    ImagenTexto: {
      label: "Foto con texto",
      fields: {
        imagen: campoImagen("Foto"),
        titulo: { type: "text", label: "Título" },
        texto: { type: "textarea", label: "Texto" },
        boton1: { type: "object", label: "Botón", objectFields: camposBoton },
        lado: { type: "radio", label: "Foto a la", options: [{ label: "Izquierda", value: "izquierda" }, { label: "Derecha", value: "derecha" }] },
        fondo: { type: "select", label: "Color de fondo", options: FONDOS },
      },
      defaultProps: {
        imagen: "", titulo: "Hechos en nuestro taller", texto: "Cuéntale a tus clientes algo de tu fábrica, tus materiales o tu temporada.",
        boton1: { texto: "Ver catálogo", enlace: "/catalogo" }, lado: "izquierda", fondo: "blanco",
      },
      render: ({ imagen, titulo, texto, boton1, lado, fondo }) => {
        const osc = esOscuro(fondo);
        return (
          <section className={claseFondo[fondo]}>
            <div className="contenedor grid items-center gap-8 py-14 md:grid-cols-2">
              <div className={lado === "derecha" ? "md:order-2" : ""}>
                {imagen
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={imagen} alt={titulo} className="aspect-[4/3] w-full rounded-lg object-cover" />
                  : <div className="grid aspect-[4/3] place-items-center rounded-lg bg-crema text-sm text-tinta-suave">Sube una foto en el panel derecho</div>}
              </div>
              <div>
                <h2 className="text-2xl font-bold sm:text-3xl">{titulo}</h2>
                {texto && <p className={`mt-3 whitespace-pre-line ${osc ? "text-white/80" : "text-tinta-suave"}`}>{texto}</p>}
                <div className="mt-6"><Boton {...boton1} estilo="primario" oscuro={osc} /></div>
              </div>
            </div>
          </section>
        );
      },
    },

    Imagen: {
      label: "Foto o banner",
      fields: {
        imagen: campoImagen("Foto"),
        alt: { type: "text", label: "Descripción corta (para Google)" },
        enlace: { type: "text", label: "Al hacer clic lleva a (opcional, ej. /catalogo)" },
        ancho: { type: "radio", label: "Ancho", options: [{ label: "Toda la pantalla", value: "completo" }, { label: "Con márgenes", value: "contenedor" }] },
      },
      defaultProps: { imagen: "", alt: "", enlace: "", ancho: "contenedor" },
      render: ({ imagen, alt, enlace, ancho, puck }) => {
        if (!imagen) {
          return puck.isEditing
            ? <section className="contenedor py-6"><div className="grid h-48 place-items-center rounded-lg border border-dashed border-borde text-sm text-tinta-suave">Sube una foto en el panel derecho</div></section>
            : <></>;
        }
        // eslint-disable-next-line @next/next/no-img-element
        const img = <img src={imagen} alt={alt} className={`w-full object-cover ${ancho === "contenedor" ? "rounded-lg" : ""}`} />;
        return (
          <section className={ancho === "contenedor" ? "contenedor py-6" : ""}>
            {enlace && enlace.startsWith("/") ? <Link href={enlace}>{img}</Link> : img}
          </section>
        );
      },
    },

    Texto: {
      label: "Título y texto",
      fields: {
        titulo: { type: "text", label: "Título" },
        texto: { type: "textarea", label: "Texto" },
        alineacion: { type: "radio", label: "Alineación", options: [{ label: "Izquierda", value: "left" }, { label: "Centro", value: "center" }] },
        fondo: { type: "select", label: "Color de fondo", options: FONDOS },
        espacio: { type: "select", label: "Espacio arriba y abajo", options: ESPACIO },
      },
      defaultProps: { titulo: "Nuevo título", texto: "Escribe aquí tu texto.", alineacion: "left", fondo: "blanco", espacio: "py-12" },
      render: ({ titulo, texto, alineacion, fondo, espacio }) => (
        <section className={claseFondo[fondo]}>
          <div className={`contenedor ${espacio} ${alineacion === "center" ? "text-center" : ""}`}>
            <div className={alineacion === "center" ? "mx-auto max-w-2xl" : "max-w-3xl"}>
              {titulo && <h2 className="text-2xl font-bold sm:text-3xl">{titulo}</h2>}
              {texto && <p className={`mt-3 whitespace-pre-line text-base sm:text-lg ${esOscuro(fondo) ? "text-white/80" : "text-tinta-suave"}`}>{texto}</p>}
            </div>
          </div>
        </section>
      ),
    },

    Columnas: {
      label: "Dos columnas",
      fields: {
        izquierda: { type: "slot", label: "Columna izquierda" },
        derecha: { type: "slot", label: "Columna derecha" },
        proporcion: { type: "radio", label: "Tamaño", options: [{ label: "Mitad y mitad", value: "1-1" }, { label: "Izquierda más ancha", value: "2-1" }, { label: "Derecha más ancha", value: "1-2" }] },
      },
      defaultProps: { izquierda: [], derecha: [], proporcion: "1-1" },
      render: ({ izquierda: Izquierda, derecha: Derecha, proporcion }) => (
        <div className={`grid md:gap-0 ${proporcion === "2-1" ? "md:grid-cols-[2fr_1fr]" : proporcion === "1-2" ? "md:grid-cols-[1fr_2fr]" : "md:grid-cols-2"}`}>
          <Izquierda className="min-h-16 min-w-0" />
          <Derecha className="min-h-16 min-w-0" />
        </div>
      ),
    },

    Espacio: {
      label: "Espacio en blanco",
      fields: { alto: { type: "number", label: "Alto en píxeles", min: 8, max: 200 } },
      defaultProps: { alto: 40 },
      render: ({ alto }) => <div style={{ height: alto }} aria-hidden="true" />,
    },
  },
};

/** La página de inicio tal como estaba diseñada, armada con bloques. */
export const INICIO_PREDETERMINADO: Data = {
  root: { props: {} },
  content: [
    { type: "Portada", props: { id: "portada", ...config.components.Portada.defaultProps } },
    { type: "Beneficios", props: { id: "beneficios", ...config.components.Beneficios.defaultProps } },
    { type: "Categorias", props: { id: "categorias", ...config.components.Categorias.defaultProps } },
    { type: "Productos", props: { id: "destacados", ...config.components.Productos.defaultProps } },
    { type: "Pasos", props: { id: "pasos", ...config.components.Pasos.defaultProps } },
    { type: "Productos", props: { id: "novedades", ...config.components.Productos.defaultProps, titulo: "Novedades", fuente: "nuevos", cantidad: 4 } },
    { type: "Llamado", props: { id: "llamado", ...config.components.Llamado.defaultProps } },
  ],
};
