"use client";
import Link from "next/link";
import { useState } from "react";
import { useCarrito } from "./carrito-contexto";
import { IconoBolsa, IconoMenu } from "./iconos";

export function BotonCarrito() {
  const { unidades, listo } = useCarrito();
  return (
    <Link href="/carrito" className="relative grid size-10 place-items-center rounded-full hover:bg-crema" aria-label={`Mi pedido, ${unidades} unidades`}>
      <IconoBolsa />
      {listo && unidades > 0 && (
        <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-marca px-1 text-[10px] font-bold text-white">
          {unidades > 999 ? "999+" : unidades}
        </span>
      )}
    </Link>
  );
}

export function MenuMovil({ enlaces }: { enlaces: { href: string; texto: string }[] }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="md:hidden">
      <button onClick={() => setAbierto((a) => !a)} className="grid size-10 place-items-center rounded-full hover:bg-crema" aria-label="Menú" aria-expanded={abierto}>
        <IconoMenu />
      </button>
      {abierto && (
        <div className="absolute inset-x-0 top-full border-b border-borde bg-white shadow-lg">
          <nav className="contenedor flex flex-col py-2" aria-label="Menú móvil">
            {enlaces.map((e) => (
              <Link key={e.href} href={e.href} onClick={() => setAbierto(false)} className="border-b border-borde py-3 text-sm font-semibold last:border-0">
                {e.texto}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </div>
  );
}
