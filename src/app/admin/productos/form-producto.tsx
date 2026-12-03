import { FormAccion } from "../ui";
import { guardarProducto } from "../acciones";

type P = {
  id?: string; nombre?: string; slug?: string; marca_id?: string | null; categoria_id?: string | null; descripcion?: string | null;
  beneficios?: string[]; composicion?: string | null; cuidados?: string | null; contenido_paquete?: string | null;
  tiempo_despacho?: string | null; es_nuevo?: boolean; destacado?: boolean; estado?: string;
};

export function FormProducto({ p = {}, categorias, marcas }: { p?: P; categorias: { id: string; nombre: string }[]; marcas: { id: string; nombre: string }[] }) {
  return (
    <FormAccion accion={guardarProducto} boton={p.id ? "Guardar producto" : "Crear producto"} className="tarjeta space-y-3 p-4">
      {p.id && <input type="hidden" name="id" value={p.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block sm:col-span-2"><span className="etiqueta">Nombre</span><input name="nombre" defaultValue={p.nombre} className="campo" required /></label>
        <label className="block"><span className="etiqueta">Categoría</span>
          <select name="categoria_id" defaultValue={p.categoria_id ?? ""} className="campo" required>
            <option value="" disabled>Elige…</option>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </label>
        <label className="block"><span className="etiqueta">Marca</span>
          <select name="marca_id" defaultValue={p.marca_id ?? ""} className="campo">
            <option value="">Sin marca</option>
            {marcas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </label>
        <label className="block sm:col-span-2"><span className="etiqueta">Descripción</span><textarea name="descripcion" rows={3} defaultValue={p.descripcion ?? ""} className="campo" /></label>
        <label className="block"><span className="etiqueta">Beneficios (uno por línea)</span><textarea name="beneficios" rows={3} defaultValue={(p.beneficios ?? []).join("\n")} className="campo" /></label>
        <label className="block"><span className="etiqueta">Composición</span><textarea name="composicion" rows={3} defaultValue={p.composicion ?? ""} className="campo" /></label>
        <label className="block"><span className="etiqueta">Cuidados</span><input name="cuidados" defaultValue={p.cuidados ?? ""} className="campo" /></label>
        <label className="block"><span className="etiqueta">Contenido del paquete</span><input name="contenido_paquete" defaultValue={p.contenido_paquete ?? ""} className="campo" /></label>
        <label className="block"><span className="etiqueta">Tiempo de despacho</span><input name="tiempo_despacho" defaultValue={p.tiempo_despacho ?? ""} placeholder="24 a 48 horas" className="campo" /></label>
        <label className="block"><span className="etiqueta">Dirección web (opcional)</span><input name="slug" defaultValue={p.slug} placeholder="se genera del nombre" className="campo" /></label>
      </div>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="es_nuevo" defaultChecked={p.es_nuevo} /> Nuevo</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="destacado" defaultChecked={p.destacado} /> Destacado en inicio</label>
        <label className="flex items-center gap-2">Estado
          <select name="estado" defaultValue={p.estado ?? "borrador"} className="campo w-auto py-1.5">
            <option value="borrador">Borrador (no se ve en la tienda)</option>
            <option value="publicado">Publicado</option>
            <option value="archivado">Archivado</option>
          </select>
        </label>
      </div>
    </FormAccion>
  );
}
