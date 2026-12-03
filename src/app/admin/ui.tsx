"use client";
import { useActionState } from "react";
import type { Resultado } from "./acciones";

/** Formulario con mensaje de resultado (éxito o error de la base de datos). */
export function FormAccion({
  accion,
  children,
  className = "",
  boton,
  variante = "primario",
}: {
  accion: (prev: Resultado, f: FormData) => Promise<Resultado>;
  children?: React.ReactNode;
  className?: string;
  boton: string;
  variante?: "primario" | "borde" | "peligro";
}) {
  const [estado, enviar, enviando] = useActionState(accion, null);
  const clase = variante === "primario" ? "btn-primario" : variante === "peligro" ? "btn border border-alerta text-alerta hover:bg-alerta/5" : "btn-borde";
  return (
    <form action={enviar} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={enviando} className={`${clase} py-2`}>{enviando ? "Guardando…" : boton}</button>
        {estado?.ok && <span className="text-sm text-marca-osc" role="status">{estado.ok}</span>}
        {estado?.error && <span className="text-sm text-alerta" role="alert">{estado.error}</span>}
      </div>
    </form>
  );
}
