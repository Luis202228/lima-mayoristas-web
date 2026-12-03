const soles = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN", minimumFractionDigits: 2 });

export function S(n: number | string | null | undefined) {
  return soles.format(Number(n ?? 0));
}

const fecha = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" });
export function fechaHora(iso: string | null | undefined) {
  return iso ? fecha.format(new Date(iso)) : "—";
}

export const nombreEstado: Record<string, string> = {
  pendiente: "Pendiente de confirmación",
  confirmado: "Confirmado",
  pagado: "Pagado",
  en_preparacion: "En preparación",
  despachado: "Despachado",
  entregado: "Entregado",
  cancelado: "Cancelado",
  vencido: "Vencido",
};

export const nombreCanal: Record<string, string> = {
  web: "Web",
  whatsapp: "WhatsApp",
  tiktok_live: "TikTok Live",
  redes: "Redes sociales",
  presencial: "Tienda",
  telefono: "Teléfono",
};

export const nombreDisponibilidad: Record<string, string> = {
  en_stock: "En stock",
  pocas: "Pocas unidades",
  agotado: "Agotado",
  preventa: "Preventa",
};
