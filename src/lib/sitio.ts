/** Datos del negocio. Se cambian con variables de entorno en Hostinger, sin tocar código. */
export const sitio = {
  nombre: "Lima Mayoristas",
  url: process.env.NEXT_PUBLIC_SITIO_URL ?? "https://limamayoristas.com",
  whatsapp: (process.env.NEXT_PUBLIC_WHATSAPP ?? "").replace(/\D/g, ""),
  telefonoVisible: process.env.NEXT_PUBLIC_TELEFONO_VISIBLE ?? "",
  email: process.env.NEXT_PUBLIC_EMAIL ?? "",
  direccion: process.env.NEXT_PUBLIC_DIRECCION ?? "Lima, Perú",
  horario: process.env.NEXT_PUBLIC_HORARIO ?? "Lunes a sábado, 9:00 a. m. a 6:00 p. m.",
  ruc: process.env.NEXT_PUBLIC_RUC ?? "",
  razonSocial: process.env.NEXT_PUBLIC_RAZON_SOCIAL ?? "",
  instagram: process.env.NEXT_PUBLIC_INSTAGRAM ?? "",
  facebook: process.env.NEXT_PUBLIC_FACEBOOK ?? "",
  tiktok: process.env.NEXT_PUBLIC_TIKTOK ?? "",
};

export function enlaceWhatsApp(mensaje: string) {
  const base = sitio.whatsapp ? `https://wa.me/${sitio.whatsapp}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(mensaje)}`;
}
