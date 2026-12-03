import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import "./globals.css";
import { Cabecera } from "@/components/cabecera";
import { Pie } from "@/components/pie";
import { BotonWhatsAppFlotante } from "@/components/whatsapp";
import { CarritoProvider } from "@/components/carrito-contexto";
import { sitio } from "@/lib/sitio";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], weight: ["600", "700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL(sitio.url),
  title: {
    default: "Lima Mayoristas | Fabricantes de ropa de cama al por mayor",
    template: "%s | Lima Mayoristas",
  },
  description:
    "Fabricantes e importadores de ropa de cama: cobertores, sábanas, edredones y almohadas al por mayor. Precios de fábrica y envíos a todo el Perú.",
  openGraph: { type: "website", locale: "es_PE", siteName: "Lima Mayoristas" },
};

export const viewport: Viewport = { themeColor: "#16181d" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${inter.variable} ${montserrat.variable} antialiased`}>
      <body className="flex min-h-screen flex-col">
        <CarritoProvider>
          <Cabecera />
          <main className="flex-1">{children}</main>
          <Pie />
          <BotonWhatsAppFlotante />
        </CarritoProvider>
      </body>
    </html>
  );
}
