import { exigirPersonal } from "@/lib/personal";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { Titulo } from "../componentes";
import { FormAccion } from "../ui";
import { guardarCategoria, guardarConfiguracion } from "../acciones";

export const metadata = { title: "Configuración" };

export default async function Configuracion() {
  await exigirPersonal(["admin", "gerente"]);
  const s = await crearClienteServidor();
  const [{ data: c }, { data: cats }, { data: marcas }, { count: demo }] = await Promise.all([
    s.from("configuracion").select("*").eq("id", 1).single(),
    s.from("categorias").select("id, nombre").order("orden"),
    s.from("marcas").select("id, nombre").order("orden"),
    s.from("productos").select("id", { count: "exact", head: true }).eq("es_demo", true),
  ]);

  return (
    <div className="space-y-6">
      <Titulo>Configuración</Titulo>
      <FormAccion accion={guardarConfiguracion} boton="Guardar reglas" className="tarjeta space-y-3 p-4">
        <h2 className="font-bold">Reglas del negocio</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block"><span className="etiqueta">Margen mínimo (%)</span><input name="margen" type="number" step="0.5" min="0" defaultValue={c?.margen_minimo_pct} className="campo" /></label>
          <label className="block"><span className="etiqueta">Horas para que venza un pedido sin confirmar</span><input name="horas" type="number" min="1" defaultValue={c?.horas_vencimiento_pedido} className="campo" /></label>
          <label className="block"><span className="etiqueta">“Pocas unidades” desde</span><input name="umbral" type="number" min="0" defaultValue={c?.umbral_pocas_unidades} className="campo" /></label>
        </div>
        <p className="text-xs text-tinta-suave">Solo gerencia puede cambiar estas reglas. Cada cambio queda registrado.</p>
      </FormAccion>

      <div className="grid gap-4 md:grid-cols-2">
        <FormAccion accion={guardarCategoria} boton="Agregar categoría" variante="borde" className="tarjeta space-y-3 p-4">
          <h2 className="font-bold">Categorías</h2>
          <ul className="flex flex-wrap gap-2 text-sm">{(cats ?? []).map((x) => <li key={x.id} className="rounded-full bg-crema px-3 py-1">{x.nombre}</li>)}</ul>
          <input type="hidden" name="tipo" value="categoria" />
          <input name="nombre" placeholder="Nueva categoría" className="campo" required aria-label="Nueva categoría" />
        </FormAccion>
        <FormAccion accion={guardarCategoria} boton="Agregar marca" variante="borde" className="tarjeta space-y-3 p-4">
          <h2 className="font-bold">Marcas</h2>
          <ul className="flex flex-wrap gap-2 text-sm">{(marcas ?? []).map((x) => <li key={x.id} className="rounded-full bg-crema px-3 py-1">{x.nombre}</li>)}</ul>
          <input type="hidden" name="tipo" value="marca" />
          <input name="nombre" placeholder="Nueva marca" className="campo" required aria-label="Nueva marca" />
        </FormAccion>
      </div>

      {(demo ?? 0) > 0 && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Hay {demo} productos de demostración (marcados “Demo”). Antes del lanzamiento se borran todos de una vez; los datos reales no se tocan.
        </p>
      )}
    </div>
  );
}
