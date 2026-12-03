import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPersonal } from "@/lib/personal";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { S } from "@/lib/formato";
import { Demo, Titulo } from "../../componentes";
import { FormAccion } from "../../ui";
import { borrarImagen, guardarVariante, subirImagen } from "../../acciones";
import { FormProducto } from "../form-producto";

export const metadata = { title: "Producto" };

type Var = {
  id: string; sku: string; nombre: string; atributos: Record<string, string>; minimo_compra: number; multiplo: number;
  preventa: boolean; activa: boolean; es_demo: boolean; orden: number;
  escalas_precio: { cantidad_min: number; precio: number; lista_id: string }[];
  stock: { fisico: number; reservado: number }[];
};

const texto = (e: { cantidad_min: number; precio: number }[]) =>
  [...e].sort((a, b) => a.cantidad_min - b.cantidad_min).map((x) => `${x.cantidad_min}:${Number(x.precio).toFixed(2)}`).join(", ");


export default async function ProductoAdmin({ params }: PageProps<"/admin/productos/[id]">) {
  const u = await exigirPersonal(["vendedor", "admin", "gerente"]);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const s = await crearClienteServidor();
  const [{ data: p }, { data: cats }, { data: marcas }, { data: listas }] = await Promise.all([
    s.from("productos").select(`*, imagenes ( id, url, alt, orden, variante_id ),
        variantes ( id, sku, nombre, atributos, minimo_compra, multiplo, preventa, activa, es_demo, orden,
                    escalas_precio ( cantidad_min, precio, lista_id ), stock ( fisico, reservado ) )`).eq("id", id).maybeSingle(),
    s.from("categorias").select("id, nombre").order("orden"),
    s.from("marcas").select("id, nombre").order("orden"),
    s.from("listas_precio").select("id, codigo"),
  ]);
  if (!p) notFound();
  const idLista = Object.fromEntries((listas ?? []).map((l) => [l.codigo, l.id]));
  const variantes = ((p.variantes as Var[]) ?? []).sort((a, b) => a.orden - b.orden || a.sku.localeCompare(b.sku));
  const imagenes = ((p.imagenes as { id: string; url: string; alt: string | null; orden: number }[]) ?? []).sort((a, b) => a.orden - b.orden);

  let costos: Record<string, number> = {};
  if (u.veFinanzas && variantes.length) {
    const { data } = await s.from("variante_costos").select("variante_id, costo_unitario").in("variante_id", variantes.map((v) => v.id));
    costos = Object.fromEntries((data ?? []).map((c) => [c.variante_id, Number(c.costo_unitario)]));
  }
  const { data: conf } = u.veFinanzas ? await s.from("configuracion").select("margen_minimo_pct").eq("id", 1).single() : { data: null };
  const margenMin = Number(conf?.margen_minimo_pct ?? 0);

  const formVariante = (v?: Var) => (
    <FormAccion accion={guardarVariante} boton={v ? "Guardar variante" : "Agregar variante"} variante={v ? "borde" : "primario"} className="space-y-3">
      <input type="hidden" name="producto" value={p.id} />
      {v && <input type="hidden" name="id" value={v.id} />}
      <div className="grid gap-2 sm:grid-cols-4">
        <label className="block"><span className="etiqueta">SKU</span><input name="sku" defaultValue={v?.sku} className="campo font-mono uppercase" required /></label>
        <label className="block"><span className="etiqueta">Medida</span><input name="medida" defaultValue={v?.atributos.medida} placeholder="2 plazas" className="campo" /></label>
        <label className="block"><span className="etiqueta">Color</span><input name="color" defaultValue={v?.atributos.color} className="campo" /></label>
        <label className="block"><span className="etiqueta">Diseño</span><input name="diseno" defaultValue={v?.atributos.diseno} className="campo" /></label>
        <label className="block"><span className="etiqueta">Mínimo de compra</span><input name="minimo_compra" type="number" min="1" defaultValue={v?.minimo_compra ?? 1} className="campo" /></label>
        <label className="block"><span className="etiqueta">Múltiplo</span><input name="multiplo" type="number" min="1" defaultValue={v?.multiplo ?? 1} className="campo" /></label>
        <label className="block sm:col-span-2"><span className="etiqueta">Nombre visible (opcional)</span><input name="nombre" defaultValue={v?.nombre} placeholder="se arma con medida y color" className="campo" /></label>
      </div>
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_140px]">
        <label className="block"><span className="etiqueta">Precios lista general (cantidad:precio)</span>
          <input name="escalas" defaultValue={v ? texto(v.escalas_precio.filter((e) => e.lista_id === idLista.general)) : ""} placeholder="1:79.90, 6:72, 12:67.70" className="campo font-mono" required={!v} /></label>
        <label className="block"><span className="etiqueta">Precios distribuidor</span>
          <input name="escalas_dist" defaultValue={v ? texto(v.escalas_precio.filter((e) => e.lista_id === idLista.distribuidor)) : ""} placeholder="1:64.80" className="campo font-mono" /></label>
        <label className="block"><span className="etiqueta">Costo unitario S/</span>
          <input name="costo" type="number" step="0.01" min="0" defaultValue={v ? costos[v.id] : undefined} className="campo" /></label>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="activa" defaultChecked={v?.activa ?? true} /> Activa (se vende)</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="preventa" defaultChecked={v?.preventa} /> Preventa</label>
      </div>
    </FormAccion>
  );

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/productos" className="text-sm text-tinta-suave">← Productos</Link>
        <Titulo accion={p.estado === "publicado" ? <Link href={`/producto/${p.slug}`} className="btn-borde py-2" target="_blank">Ver en la tienda ↗</Link> : undefined}>
          {p.nombre}<Demo si={p.es_demo} />
        </Titulo>
      </div>

      {u.veFinanzas ? <FormProducto p={p} categorias={cats ?? []} marcas={marcas ?? []} /> : (
        <p className="tarjeta p-4 text-sm text-tinta-suave">Solo administración y gerencia pueden editar productos y precios.</p>
      )}

      <section>
        <h2 className="mb-3 text-lg font-bold">Variantes y precios</h2>
        {u.veFinanzas && <p className="mb-3 text-sm text-tinta-suave">Margen mínimo vigente: {margenMin}%. Un precio por debajo del costo + margen solo lo puede guardar gerencia.</p>}
        <div className="space-y-2">
          {variantes.map((v) => {
            const disp = v.stock.reduce((a, x) => a + x.fisico - x.reservado, 0);
            const gen = v.escalas_precio.filter((e) => e.lista_id === idLista.general).sort((a, b) => a.cantidad_min - b.cantidad_min);
            const costo = costos[v.id];
            const menor = gen.length ? Math.min(...gen.map((e) => Number(e.precio))) : null;
            return (
              <details key={v.id} className="tarjeta group">
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 p-3 text-sm">
                  <span className="font-mono font-semibold">{v.sku}</span>
                  <span>{v.nombre}</span>
                  {!v.activa && <span className="rounded bg-gray-100 px-1.5 text-xs">inactiva</span>}
                  <span className="text-tinta-suave">{gen.map((e) => `${e.cantidad_min}+ ${S(e.precio)}`).join(" · ") || "sin precio"}</span>
                  {u.veFinanzas && costo !== undefined && menor !== null && (
                    <span className={`text-xs ${((menor - costo) / menor) * 100 < margenMin ? "text-alerta" : "text-tinta-suave"}`}>
                      costo {S(costo)} · margen mín. {(((menor - costo) / menor) * 100).toFixed(0)}%
                    </span>
                  )}
                  <span className={`ml-auto tabular-nums ${disp <= 0 ? "text-alerta" : ""}`}>{disp} disp.</span>
                </summary>
                {u.veFinanzas && <div className="border-t border-borde p-3">{formVariante(v)}</div>}
              </details>
            );
          })}
          {!variantes.length && <p className="text-sm text-tinta-suave">Este producto aún no tiene variantes. Sin variantes no aparece en la tienda.</p>}
        </div>
        {u.veFinanzas && (
          <div className="tarjeta mt-4 p-4">
            <h3 className="mb-3 font-bold">Nueva variante</h3>
            {formVariante()}
            <p className="mt-2 text-xs text-tinta-suave">El stock inicial se carga en Inventario con una “entrada”.</p>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">Fotos</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {imagenes.map((im) => (
            <figure key={im.id} className="tarjeta overflow-hidden">
              <img src={im.url} alt={im.alt ?? ""} className="aspect-square w-full object-cover" />
              {u.veFinanzas && (
                <form action={borrarImagen} className="p-2">
                  <input type="hidden" name="id" value={im.id} /><input type="hidden" name="producto" value={p.id} />
                  <button className="text-xs text-alerta">Quitar foto</button>
                </form>
              )}
            </figure>
          ))}
          {!imagenes.length && <p className="col-span-full text-sm text-tinta-suave">Sin fotos. La tienda muestra “Foto próximamente”.</p>}
        </div>
        {u.veFinanzas && (
          <FormAccion accion={subirImagen} boton="Subir foto" variante="borde" className="tarjeta mt-3 flex flex-wrap items-end gap-3 p-4">
            <input type="hidden" name="producto" value={p.id} />
            <label className="block"><span className="etiqueta">Foto (JPG, PNG o WebP, máx. 5 MB)</span><input type="file" name="archivo" accept="image/jpeg,image/png,image/webp" required className="text-sm" /></label>
            <label className="block"><span className="etiqueta">Descripción corta</span><input name="alt" className="campo" placeholder="Cobertor gris en cama" /></label>
          </FormAccion>
        )}
      </section>
    </div>
  );
}
