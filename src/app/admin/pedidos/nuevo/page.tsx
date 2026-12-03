import Link from "next/link";
import { exigirPersonal } from "@/lib/personal";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { nombreCanal } from "@/lib/formato";
import { Titulo } from "../../componentes";
import { FormAccion } from "../../ui";
import { crearEmpresa, crearPedidoPersonal } from "../../acciones";

export const metadata = { title: "Nuevo pedido" };

export default async function NuevoPedido() {
  await exigirPersonal(["vendedor", "admin", "gerente"]);
  const s = await crearClienteServidor();
  const { data: empresas } = await s.from("empresas").select("id, razon_social, numero_documento").order("razon_social").limit(1000);

  return (
    <div>
      <Link href="/admin/pedidos" className="text-sm text-tinta-suave">← Pedidos</Link>
      <Titulo>Nuevo pedido</Titulo>
      <p className="mb-4 max-w-2xl text-sm text-tinta-suave">Para pedidos que llegan por WhatsApp, TikTok Live, teléfono o en tienda. Los precios se calculan solos según la escala y la lista del cliente, y el stock se valida al guardar.</p>
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <FormAccion accion={crearPedidoPersonal} boton="Crear pedido" className="tarjeta space-y-3 p-4">
          <label className="block"><span className="etiqueta">Cliente</span>
            <select name="empresa" className="campo" required defaultValue="">
              <option value="" disabled>Elige un cliente…</option>
              {(empresas ?? []).map((e) => <option key={e.id} value={e.id}>{e.razon_social} · {e.numero_documento}</option>)}
            </select>
          </label>
          <label className="block"><span className="etiqueta">Canal</span>
            <select name="canal" className="campo" defaultValue="whatsapp">
              {Object.entries(nombreCanal).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="block"><span className="etiqueta">Productos: un SKU y cantidad por línea</span>
            <textarea name="lineas" rows={6} className="campo font-mono" placeholder={"DEMO-01-P2-GRI 12\nDEMO-03-QN-BEI 6"} required />
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block sm:col-span-2"><span className="etiqueta">Dirección o agencia de destino</span><input name="direccion" className="campo" /></label>
            <label className="block"><span className="etiqueta">Departamento</span><input name="departamento" defaultValue="Lima" className="campo" /></label>
          </div>
          <label className="block"><span className="etiqueta">Agencia de transporte</span><input name="agencia" className="campo" placeholder="Shalom, Olva, Marvisur…" /></label>
          <label className="block"><span className="etiqueta">Notas</span><input name="notas" className="campo" /></label>
        </FormAccion>

        <FormAccion accion={crearEmpresa} boton="Crear cliente" variante="borde" className="tarjeta h-fit space-y-3 p-4">
          <h2 className="font-bold">¿Cliente nuevo?</h2>
          <div className="grid grid-cols-[90px_1fr] gap-2">
            <select name="tipo_documento" className="campo" aria-label="Tipo de documento"><option>DNI</option><option>RUC</option><option>CE</option></select>
            <input name="numero_documento" className="campo" placeholder="Número" required aria-label="Número de documento" />
          </div>
          <input name="razon_social" className="campo" placeholder="Nombre o razón social" required aria-label="Nombre o razón social" />
          <input name="telefono" className="campo" placeholder="Celular" aria-label="Celular" />
        </FormAccion>
      </div>
    </div>
  );
}
