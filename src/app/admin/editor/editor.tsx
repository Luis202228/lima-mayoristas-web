"use client";
import "@puckeditor/core/puck.css";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Puck, type Data } from "@puckeditor/core";
import { config, INICIO_PREDETERMINADO, type DatosTienda } from "@/editor/config";
import { cargarVersion, guardarBorrador, publicarPagina } from "@/editor/acciones";
import { fechaHora } from "@/lib/formato";

// Textos del editor en español
const diccionario = {
  "header-publish": "Publicar",
  "header-undo": "Deshacer",
  "header-redo": "Rehacer",
  "header-toggle-leftsidebar": "Mostrar u ocultar bloques",
  "header-toggle-rightsidebar": "Mostrar u ocultar opciones",
  "header-toggle-menubar": "Menú",
  "action-selectparent": "Elegir el bloque que lo contiene",
  "action-drag": "Arrastra para mover",
  "action-duplicate": "Duplicar",
  "action-delete": "Eliminar",
  "label-page": "Página",
  "label-component": "Bloque",
  "outline-empty": "Sin bloques",
  "outline-item-collapse": "Contraer",
  "outline-item-expand": "Expandir",
  "outline-header-title": "Orden de la página",
  "outline-header-collapseall": "Contraer todo",
  "outline-item-duplicate": "Duplicar",
  "outline-item-delete": "Eliminar",
  "drawer-category-collapse": "Contraer {title}",
  "drawer-category-expand": "Expandir {title}",
  "drawer-category-other": "Otros",
  "canvas-noconfig": "Bloque desconocido: {type}",
  "field-readonly": "Solo lectura",
  "field-arrayitem-summary": "Elemento {index}",
  "field-arrayitem-duplicate": "Duplicar",
  "field-arrayitem-delete": "Eliminar",
  "viewport-zoom-in": "Acercar",
  "viewport-zoom-out": "Alejar",
  "viewport-zoom-auto": "{zoom}% (automático)",
  "viewport-toggle-menu": "Tamaño de pantalla",
  "viewport-switch": "Ver como {label}",
  "viewport-switch-default": "Cambiar tamaño de pantalla",
  "plugin-blocks": "Bloques",
  "plugin-outline": "Orden",
  "plugin-fields": "Opciones",
  "plugin-components": "Bloques",
  "layout-maximize": "maximizar",
  "layout-minimize": "minimizar",
  "loader-loading": "cargando",
};

const pantallas = [
  { width: 390, height: "auto" as const, label: "Celular", icon: "Smartphone" as const },
  { width: 820, height: "auto" as const, label: "Tablet", icon: "Tablet" as const },
  { width: 1280, height: "auto" as const, label: "Computadora", icon: "Monitor" as const },
];

type Version = { id: number; fecha: string; autor: string };

export function EditorVisual({ inicial, metadata, publicadoEn, cambiosPendientes, versiones }: {
  inicial: Data; metadata: DatosTienda; publicadoEn: string | null; cambiosPendientes: boolean; versiones: Version[];
}) {
  const [clave, setClave] = useState(0); // fuerza recargar el editor al restaurar una versión
  const [datosIniciales, setDatosIniciales] = useState<Data>(inicial);
  const ultimo = useRef<Data>(inicial);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [estado, setEstado] = useState<string>(cambiosPendientes ? "Tienes cambios sin publicar" : publicadoEn ? `Publicado ${fechaHora(publicadoEn)}` : "Aún no publicado");
  const [error, setError] = useState("");
  const [publicando, setPublicando] = useState(false);
  const [verHistorial, setVerHistorial] = useState(false);

  useEffect(() => () => { if (temporizador.current) clearTimeout(temporizador.current); }, []);

  // Guardado automático del borrador 2 segundos después de cada cambio
  function alCambiar(d: Data) {
    ultimo.current = d;
    setEstado("Guardando borrador…");
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = setTimeout(async () => {
      const r = await guardarBorrador("inicio", d);
      if (r.error) { setError(r.error); setEstado("No se pudo guardar"); }
      else { setError(""); setEstado("Borrador guardado · sin publicar"); }
    }, 2000);
  }

  async function publicar(d: Data) {
    if (temporizador.current) clearTimeout(temporizador.current);
    setPublicando(true);
    const r = await publicarPagina("inicio", d);
    setPublicando(false);
    if (r.error) { setError(r.error); return; }
    setError("");
    setEstado(`Publicado ${fechaHora(r.ok)} · ya lo ven tus clientes`);
  }

  async function restaurar(id: number | "original") {
    const d = id === "original" ? { datos: INICIO_PREDETERMINADO } : await cargarVersion(id);
    if (!d.datos) { setError(d.error ?? "No se pudo cargar"); return; }
    setDatosIniciales(d.datos);
    setClave((k) => k + 1);
    setVerHistorial(false);
    alCambiar(d.datos);
  }

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-white">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-borde bg-crema px-4 py-2 text-sm">
        <Link href="/admin" className="font-semibold">← Panel</Link>
        <span className="font-bold">Editar página de inicio</span>
        <span className="text-tinta-suave" role="status">{estado}</span>
        {error && <span className="text-alerta" role="alert">{error}</span>}
        <span className="ml-auto flex items-center gap-2">
          <button type="button" onClick={() => setVerHistorial((v) => !v)} className="btn-borde py-1.5">Versiones anteriores</button>
          <a href="/" target="_blank" rel="noopener" className="btn-borde py-1.5">Ver tienda ↗</a>
        </span>
      </div>

      {verHistorial && (
        <div className="border-b border-borde bg-white px-4 py-3 text-sm">
          <p className="mb-2 text-tinta-suave">Elige una versión para cargarla en el editor. No cambia la tienda hasta que pulses Publicar.</p>
          <div className="flex flex-wrap gap-2">
            {versiones.map((v) => (
              <button key={v.id} type="button" onClick={() => restaurar(v.id)} className="rounded-md border border-borde px-3 py-1.5 hover:bg-crema">
                {fechaHora(v.fecha)}{v.autor ? ` · ${v.autor}` : ""}
              </button>
            ))}
            <button type="button" onClick={() => restaurar("original")} className="rounded-md border border-borde px-3 py-1.5 hover:bg-crema">Diseño original</button>
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1">
        <Puck
          key={clave}
          config={config}
          data={datosIniciales}
          metadata={metadata}
          onChange={alCambiar}
          onPublish={publicar}
          dictionary={diccionario}
          viewports={pantallas}
          headerTitle="Página de inicio"
          height="100%"
          renderHeaderActions={({ state }) => (
            <button type="button" disabled={publicando} onClick={() => publicar(state.data)} className="btn-marca py-2">
              {publicando ? "Publicando…" : "Publicar"}
            </button>
          )}
        />
      </div>
    </div>
  );
}
