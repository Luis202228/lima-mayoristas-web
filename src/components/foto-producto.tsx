import Image from "next/image";

/** Foto del producto o un marcador honesto mientras no haya foto real. */
export function FotoProducto({ url, alt, prioridad = false, tamanos = "(max-width: 768px) 50vw, 25vw" }: { url?: string | null; alt: string; prioridad?: boolean; tamanos?: string }) {
  if (url) {
    return <Image src={url} alt={alt} fill sizes={tamanos} priority={prioridad} className="object-cover" />;
  }
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-crema text-tinta-suave">
      <svg viewBox="0 0 24 24" className="size-8 opacity-50" aria-hidden="true"><path fill="currentColor" d="M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm1 2v8.6l3.5-3.5 3 3 4-4L19 14.6V7H5Zm4 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z" /></svg>
      <span className="text-[11px] font-medium uppercase tracking-wider">Foto próximamente</span>
    </div>
  );
}
