import { enlaceWhatsApp } from "@/lib/sitio";
import { IconoWhatsApp } from "./iconos";

export function BotonWhatsAppFlotante() {
  return (
    <a
      href={enlaceWhatsApp("Hola Lima Mayoristas, tengo una consulta.")}
      target="_blank"
      rel="noopener"
      aria-label="Escríbenos por WhatsApp"
      className="fixed bottom-5 right-5 z-30 grid size-14 place-items-center rounded-full bg-whatsapp text-white shadow-lg shadow-black/20 transition-transform hover:scale-105"
    >
      <IconoWhatsApp className="size-7" />
    </a>
  );
}
