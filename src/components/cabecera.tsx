import Link from "next/link";
import { categorias, usuarioActual } from "@/lib/datos";
import { sitio } from "@/lib/sitio";
import { ROLES_PERSONAL } from "@/lib/tipos";
import { IconoBuscar, IconoUsuario } from "./iconos";
import { BotonCarrito, MenuMovil } from "./cabecera-cliente";

export async function Cabecera() {
  const [cats, usuario] = await Promise.all([categorias(), usuarioActual()]);
  const esPersonal = usuario?.perfil && (ROLES_PERSONAL as readonly string[]).includes(usuario.perfil.rol);
  const enlaces = [
    { href: "/catalogo", texto: "Catálogo" },
    ...cats.slice(0, 4).map((c) => ({ href: `/catalogo?categoria=${c.slug}`, texto: c.nombre })),
    { href: "/ventas-por-mayor", texto: "Ventas por mayor" },
    { href: "/contacto", texto: "Contacto" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-borde bg-white/95 backdrop-blur">
      <div className="bg-tinta px-4 py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-white">
        Envíos a todo el Perú y delivery en Lima Metropolitana
      </div>
      <div className="contenedor flex h-16 items-center gap-3">
        <MenuMovil enlaces={enlaces} />
        <Link href="/" className="font-titulo text-lg font-extrabold leading-none tracking-tight sm:text-xl">
          {sitio.nombre}
        </Link>
        <form action="/catalogo" className="ml-4 hidden flex-1 md:block" role="search">
          <label className="flex max-w-md items-center gap-2 rounded-md border border-borde bg-crema px-3 focus-within:border-tinta">
            <IconoBuscar className="size-4 text-tinta-suave" />
            <input name="q" type="search" placeholder="Buscar cobertores, sábanas, medidas…" className="w-full bg-transparent py-2 text-sm outline-none" />
          </label>
        </form>
        <nav className="ml-auto flex items-center gap-1" aria-label="Cuenta">
          <Link href="/catalogo" className="grid size-10 place-items-center rounded-full hover:bg-crema md:hidden" aria-label="Buscar">
            <IconoBuscar />
          </Link>
          {esPersonal && (
            <Link href="/admin" className="hidden rounded-md px-3 py-2 text-sm font-semibold hover:bg-crema sm:block">
              Panel
            </Link>
          )}
          <Link
            href={usuario ? "/cuenta" : "/ingresar"}
            className="flex items-center gap-2 rounded-full px-2 py-2 text-sm font-medium hover:bg-crema"
            aria-label={usuario ? "Mi cuenta" : "Ingresar"}
          >
            <IconoUsuario />
            <span className="hidden lg:inline">{usuario ? usuario.perfil?.nombre?.split(" ")[0] || "Mi cuenta" : "Ingresar"}</span>
          </Link>
          <BotonCarrito />
        </nav>
      </div>
      <nav className="contenedor hidden h-11 items-center gap-6 overflow-x-auto text-[13px] font-semibold md:flex" aria-label="Principal">
        {enlaces.map((e) => (
          <Link key={e.href} href={e.href} className="whitespace-nowrap text-tinta-suave hover:text-tinta">
            {e.texto}
          </Link>
        ))}
      </nav>
    </header>
  );
}
