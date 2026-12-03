import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL } from "./claves";

/** Refresca la sesión en cada visita para que no caduque mientras el cliente compra. */
export async function refrescarSesion(request: NextRequest) {
  let respuesta = NextResponse.next({ request });
  if (!SUPABASE_URL || !SUPABASE_KEY) return respuesta;

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(lista) {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        respuesta = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const ruta = request.nextUrl.pathname;
  const necesitaSesion = ruta.startsWith("/cuenta") || ruta.startsWith("/admin");
  if (necesitaSesion && !data?.claims) {
    const url = request.nextUrl.clone();
    url.pathname = "/ingresar";
    url.search = `?siguiente=${encodeURIComponent(ruta)}`;
    return NextResponse.redirect(url);
  }
  return respuesta;
}
