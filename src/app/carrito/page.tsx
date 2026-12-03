import type { Metadata } from "next";
import { usuarioActual } from "@/lib/datos";
import { CarritoCliente } from "./carrito-cliente";

export const metadata: Metadata = { title: "Mi pedido", robots: { index: false } };

export default async function PaginaCarrito() {
  const usuario = await usuarioActual();
  return (
    <div className="contenedor py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Mi pedido</h1>
      <CarritoCliente conSesion={!!usuario} conEmpresa={!!usuario?.perfil?.empresa_id} />
    </div>
  );
}
