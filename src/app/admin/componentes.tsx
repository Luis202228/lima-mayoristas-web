import { nombreEstado } from "@/lib/formato";

const COLOR_ESTADO: Record<string, string> = {
  pendiente: "bg-amber-50 text-amber-800 border-amber-200",
  confirmado: "bg-sky-50 text-sky-800 border-sky-200",
  pagado: "bg-emerald-50 text-emerald-800 border-emerald-200",
  en_preparacion: "bg-violet-50 text-violet-800 border-violet-200",
  despachado: "bg-indigo-50 text-indigo-800 border-indigo-200",
  entregado: "bg-green-50 text-green-800 border-green-200",
  cancelado: "bg-gray-100 text-gray-600 border-gray-200",
  vencido: "bg-gray-100 text-gray-600 border-gray-200",
};

export function EtiquetaEstado({ estado }: { estado: string }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${COLOR_ESTADO[estado] ?? ""}`}>
      {nombreEstado[estado] ?? estado}
    </span>
  );
}

export function Demo({ si }: { si: boolean }) {
  return si ? <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800" title="Dato de demostración: se borra antes del lanzamiento">Demo</span> : null;
}

export function Titulo({ children, accion }: { children: React.ReactNode; accion?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-titulo text-2xl font-bold">{children}</h1>
      {accion}
    </div>
  );
}

export function Cifra({ titulo, valor, nota }: { titulo: string; valor: React.ReactNode; nota?: string }) {
  return (
    <div className="tarjeta p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-tinta-suave">{titulo}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{valor}</p>
      {nota && <p className="mt-1 text-xs text-tinta-suave">{nota}</p>}
    </div>
  );
}
