"use client";
import { useActionState } from "react";
import { ingresar } from "./acciones";

export function FormIngresar({ siguiente }: { siguiente: string }) {
  const [estado, accion, enviando] = useActionState(ingresar, null);
  return (
    <form action={accion} className="mt-6 space-y-4">
      <input type="hidden" name="siguiente" value={siguiente} />
      <div>
        <label htmlFor="email" className="etiqueta">Correo</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="campo" />
      </div>
      <div>
        <label htmlFor="password" className="etiqueta">Contraseña</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="campo" />
      </div>
      {estado?.error && <p className="rounded-md bg-alerta/10 p-3 text-sm text-alerta" role="alert">{estado.error}</p>}
      <button disabled={enviando} className="btn-primario w-full">{enviando ? "Ingresando…" : "Ingresar"}</button>
    </form>
  );
}
