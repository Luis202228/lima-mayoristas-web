"use server";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type ResultadoPedido =
  | { ok: true; id: string; numero: string }
  | { ok: false; error: string; necesitaSesion?: boolean; necesitaEmpresa?: boolean };

export async function enviarPedido(
  items: { variante_id: string; cantidad: number }[],
  direccion: Record<string, string>,
  notas: string,
): Promise<ResultadoPedido> {
  const supabase = await crearClienteServidor();
  const { data: sesion } = await supabase.auth.getClaims();
  if (!sesion?.claims) return { ok: false, error: "Inicia sesión para enviar tu pedido", necesitaSesion: true };

  const limpios = items
    .filter((i) => typeof i.variante_id === "string" && Number.isInteger(i.cantidad) && i.cantidad > 0)
    .map((i) => ({ variante_id: i.variante_id, cantidad: i.cantidad }));
  if (!limpios.length) return { ok: false, error: "Tu pedido está vacío" };

  const { data, error } = await supabase.rpc("crear_pedido", {
    p_items: limpios,
    p_direccion: direccion,
    p_notas: notas.slice(0, 1000),
  });
  if (error) {
    const necesitaEmpresa = error.message.includes("datos de tu empresa");
    return { ok: false, error: error.message, necesitaEmpresa };
  }
  const { data: pedido } = await supabase.from("pedidos").select("numero").eq("id", data as string).single();
  return { ok: true, id: data as string, numero: pedido?.numero ?? "" };
}
