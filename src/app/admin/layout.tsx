import type { Metadata } from "next";
import Link from "next/link";
import { usuarioActual } from "@/lib/datos";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: { default: "Panel", template: "%s · Panel" }, robots: { index: false } };

const MENU = [
  { href: "/admin", texto: "Resumen", roles: ["vendedor", "almacen", "produccion", "admin", "gerente"] },
  { href: "/admin/pedidos", texto: "Pedidos", roles: ["vendedor", "almacen", "admin", "gerente"] },
  { href: "/admin/pedidos/nuevo", texto: "Nuevo pedido", roles: ["vendedor", "admin", "gerente"] },
  { href: "/admin/productos", texto: "Productos", roles: ["admin", "gerente", "vendedor"] },
  { href: "/admin/inventario", texto: "Inventario", roles: ["almacen", "admin", "gerente", "vendedor"] },
  { href: "/admin/clientes", texto: "Clientes", roles: ["vendedor", "admin", "gerente"] },
  { href: "/admin/editor", texto: "Editar tienda", roles: ["admin", "gerente"] },
  { href: "/admin/configuracion", texto: "Configuración", roles: ["admin", "gerente"] },
];

export default async function LayoutAdmin({ children }: LayoutProps<"/admin">) {
  const u = await usuarioActual();
  if (!u) redirect("/ingresar?siguiente=/admin");
  const rol = u.perfil?.rol ?? "cliente";
  const esPersonal = ["vendedor", "almacen", "produccion", "admin", "gerente"].includes(rol);
  if (!esPersonal) {
    return (
      <div className="contenedor py-20 text-center">
        <h1 className="text-2xl font-bold">Esta sección es solo para el equipo de Lima Mayoristas</h1>
        <Link href="/cuenta" className="btn-primario mt-6">Ir a mi cuenta</Link>
      </div>
    );
  }
  return (
    <div className="contenedor grid gap-6 py-6 lg:grid-cols-[200px_1fr]">
      <aside>
        <p className="mb-3 text-xs font-bold uppercase tracking-widest text-tinta-suave">Panel · {rol}</p>
        <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Panel">
          {MENU.filter((m) => m.roles.includes(rol)).map((m) => (
            <Link key={m.href} href={m.href} className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium hover:bg-crema">{m.texto}</Link>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
