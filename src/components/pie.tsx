import Link from "next/link";
import { sitio } from "@/lib/sitio";

export function Pie() {
  const redes = [
    { href: sitio.instagram, texto: "Instagram" },
    { href: sitio.facebook, texto: "Facebook" },
    { href: sitio.tiktok, texto: "TikTok" },
  ].filter((r) => r.href);
  return (
    <footer className="mt-16 bg-tinta text-sm text-white/70">
      <div className="contenedor grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-titulo text-lg font-extrabold text-white">{sitio.nombre}</p>
          <p className="mt-2">Fabricantes e importadores de ropa de cama. Venta por mayor a todo el Perú.</p>
        </div>
        <div>
          <p className="mb-3 font-semibold text-white">Comprar</p>
          <ul className="space-y-2">
            <li><Link href="/catalogo" className="hover:text-white">Catálogo</Link></li>
            <li><Link href="/ventas-por-mayor" className="hover:text-white">Ventas por mayor</Link></li>
            <li><Link href="/envios" className="hover:text-white">Envíos y pagos</Link></li>
            <li><Link href="/registro" className="hover:text-white">Registro de cliente</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 font-semibold text-white">Empresa</p>
          <ul className="space-y-2">
            <li><Link href="/nosotros" className="hover:text-white">Nosotros</Link></li>
            <li><Link href="/contacto" className="hover:text-white">Contacto</Link></li>
            {redes.map((r) => (
              <li key={r.texto}><a href={r.href} target="_blank" rel="noopener" className="hover:text-white">{r.texto}</a></li>
            ))}
          </ul>
        </div>
        <div>
          <Link href="/libro-de-reclamaciones" className="inline-flex items-center gap-2 rounded-md border border-white/30 px-3 py-2 font-semibold text-white hover:bg-white/10">
            Libro de Reclamaciones
          </Link>
          <p className="mt-4 text-xs leading-relaxed">
            {sitio.razonSocial && <>{sitio.razonSocial}<br /></>}
            {sitio.ruc && <>RUC {sitio.ruc}<br /></>}
            {sitio.direccion}
          </p>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs">© {new Date().getFullYear()} {sitio.nombre}. Todos los derechos reservados.</div>
    </footer>
  );
}
