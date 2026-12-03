import Link from "next/link";
import { exigirPersonal } from "@/lib/personal";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { S, nombreCanal } from "@/lib/formato";
import { Cifra, Titulo } from "./componentes";

export const metadata = { title: "Resumen" };

type Resumen = {
  ventas_total: number; ventas_hoy: number; pedidos_confirmados: number; ticket_promedio: number;
  pedidos_pendientes: number; pedidos_por_despachar: number; por_cobrar: number;
  ventas_por_canal: { canal: string; total: number; pedidos: number }[];
  ventas_por_dia: { fecha: string; total: number }[];
  ventas_por_region: { departamento: string; total: number }[];
  mas_vendidos: { sku: string; descripcion: string; unidades: number; total: number }[];
  stock_bajo: { sku: string; descripcion: string; disponible: number; minimo_alerta: number }[];
  clientes_activos: number; clientes_recurrentes: number;
  margen_bruto: number | null; margen_bruto_pct: number | null; capital_en_inventario: number | null;
};

const fechaISO = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/Lima" });
function rangoPorDefecto() {
  const ahora = new Date();
  return { hoy: fechaISO(ahora), hace30: fechaISO(new Date(ahora.getTime() - 30 * 864e5)) };
}

export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const u = await exigirPersonal();
  const sp = await searchParams;
  const { hoy, hace30 } = rangoPorDefecto();
  const desde = typeof sp.desde === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.desde) ? sp.desde : hace30;
  const hasta = typeof sp.hasta === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.hasta) ? sp.hasta : hoy;

  const s = await crearClienteServidor();
  const { data, error } = await s.rpc("dashboard_resumen", { p_desde: desde, p_hasta: hasta });
  if (error) return <p className="text-alerta">No se pudo cargar el resumen: {error.message}</p>;
  const r = data as Resumen;
  const maxDia = Math.max(1, ...r.ventas_por_dia.map((d) => Number(d.total)));
  const maxCanal = Math.max(1, ...r.ventas_por_canal.map((d) => Number(d.total)));

  return (
    <div>
      <Titulo
        accion={
          <form className="flex flex-wrap items-end gap-2 text-sm">
            <label>Desde <input type="date" name="desde" defaultValue={desde} className="campo w-auto py-1.5" /></label>
            <label>Hasta <input type="date" name="hasta" defaultValue={hasta} className="campo w-auto py-1.5" /></label>
            <button className="btn-borde py-1.5">Ver</button>
          </form>
        }
      >
        Hola, {u.perfil.nombre || "equipo"}
      </Titulo>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Cifra titulo="Ventas del periodo" valor={S(r.ventas_total)} nota={`${r.pedidos_confirmados} pedidos confirmados`} />
        <Cifra titulo="Ventas de hoy" valor={S(r.ventas_hoy)} />
        <Cifra titulo="Ticket promedio" valor={S(r.ticket_promedio)} />
        <Cifra titulo="Por cobrar" valor={S(r.por_cobrar)} nota="Pedidos confirmados sin pago completo" />
        <Link href="/admin/pedidos?estado=pendiente" className="block"><Cifra titulo="Por confirmar" valor={r.pedidos_pendientes} nota="Ver pedidos →" /></Link>
        <Link href="/admin/pedidos?estado=por_despachar" className="block"><Cifra titulo="Por despachar" valor={r.pedidos_por_despachar} nota="Ver pedidos →" /></Link>
        <Cifra titulo="Clientes activos" valor={r.clientes_activos} nota={`${r.clientes_recurrentes} compraron 2 veces o más`} />
        {u.veFinanzas ? (
          <Cifra titulo="Margen bruto" valor={r.margen_bruto === null ? "—" : S(r.margen_bruto)} nota={r.margen_bruto_pct === null ? undefined : `${r.margen_bruto_pct}% sobre ventas`} />
        ) : (
          <Cifra titulo="Stock bajo" valor={r.stock_bajo.length} nota="Variantes en o bajo el mínimo" />
        )}
      </div>

      {u.veFinanzas && r.capital_en_inventario !== null && (
        <p className="mt-3 text-sm text-tinta-suave">Capital en inventario (a costo): <strong className="text-tinta">{S(r.capital_en_inventario)}</strong></p>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="tarjeta p-4">
          <h2 className="mb-3 font-bold">Ventas por día</h2>
          {r.ventas_por_dia.length === 0 ? <p className="text-sm text-tinta-suave">Sin ventas en el periodo.</p> : (
            <div className="flex h-40 items-end gap-1" role="img" aria-label="Ventas por día">
              {r.ventas_por_dia.map((d) => (
                <div key={d.fecha} className="max-w-10 flex-1 rounded-t bg-marca/80 hover:bg-marca" style={{ height: `${(Number(d.total) / maxDia) * 100}%` }} title={`${d.fecha}: ${S(d.total)}`} />
              ))}
            </div>
          )}
        </section>
        <section className="tarjeta p-4">
          <h2 className="mb-3 font-bold">Ventas por canal</h2>
          {r.ventas_por_canal.length === 0 ? <p className="text-sm text-tinta-suave">Sin ventas en el periodo.</p> : (
            <ul className="space-y-2 text-sm">
              {r.ventas_por_canal.map((c) => (
                <li key={c.canal}>
                  <div className="flex justify-between"><span>{nombreCanal[c.canal] ?? c.canal} · {c.pedidos} ped.</span><strong className="tabular-nums">{S(c.total)}</strong></div>
                  <div className="mt-1 h-2 rounded bg-crema"><div className="h-2 rounded bg-marca" style={{ width: `${(Number(c.total) / maxCanal) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="tarjeta p-4">
          <h2 className="mb-3 font-bold">Más vendidos</h2>
          <table className="w-full text-sm">
            <tbody>
              {r.mas_vendidos.map((m) => (
                <tr key={m.sku} className="border-t border-borde first:border-0">
                  <td className="py-1.5"><span className="block">{m.descripcion}</span><span className="text-xs text-tinta-suave">{m.sku}</span></td>
                  <td className="whitespace-nowrap py-1.5 pl-2 text-right tabular-nums">{m.unidades} und</td>
                  <td className="whitespace-nowrap py-1.5 pl-2 text-right tabular-nums">{S(m.total)}</td>
                </tr>
              ))}
              {r.mas_vendidos.length === 0 && <tr><td className="text-tinta-suave">Sin ventas en el periodo.</td></tr>}
            </tbody>
          </table>
        </section>
        <section className="tarjeta p-4">
          <h2 className="mb-3 font-bold">Stock bajo el mínimo</h2>
          <table className="w-full text-sm">
            <tbody>
              {r.stock_bajo.map((m) => (
                <tr key={m.sku} className="border-t border-borde first:border-0">
                  <td className="py-1.5"><span className="block">{m.descripcion}</span><span className="text-xs text-tinta-suave">{m.sku}</span></td>
                  <td className={`whitespace-nowrap py-1.5 pl-2 text-right tabular-nums ${m.disponible <= 0 ? "font-bold text-alerta" : ""}`}>{m.disponible} disp.</td>
                  <td className="whitespace-nowrap py-1.5 pl-2 text-right text-tinta-suave tabular-nums">mín. {m.minimo_alerta}</td>
                </tr>
              ))}
              {r.stock_bajo.length === 0 && <tr><td className="text-tinta-suave">Todo el stock está sobre el mínimo.</td></tr>}
            </tbody>
          </table>
          <Link href="/admin/inventario" className="mt-3 inline-block text-sm font-semibold text-marca-osc">Ir a inventario →</Link>
        </section>
        <section className="tarjeta p-4 lg:col-span-2">
          <h2 className="mb-3 font-bold">Ventas por región</h2>
          <div className="flex flex-wrap gap-2 text-sm">
            {r.ventas_por_region.map((x) => <span key={x.departamento} className="rounded-full bg-crema px-3 py-1">{x.departamento}: <strong>{S(x.total)}</strong></span>)}
            {r.ventas_por_region.length === 0 && <span className="text-tinta-suave">Sin ventas en el periodo.</span>}
          </div>
        </section>
      </div>
    </div>
  );
}
