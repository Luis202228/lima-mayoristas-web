import type { Escala, Variante } from "./tipos";

/** Escala que aplica para una cantidad (solo para mostrar; el precio final lo calcula la base de datos). */
export function escalaPara(escalas: Escala[], cantidad: number): Escala | undefined {
  return [...escalas].sort((a, b) => b.cantidad_min - a.cantidad_min).find((e) => e.cantidad_min <= Math.max(cantidad, 1));
}

export function rangoPrecios(variantes: Variante[]) {
  const precios = variantes.flatMap((v) => v.escalas_precio.map((e) => Number(e.precio)));
  if (!precios.length) return null;
  return { min: Math.min(...precios), max: Math.max(...precios) };
}

/** Precio unitario por menor (escala desde 1) y mejor precio por volumen de un producto. */
export function preciosDestacados(variantes: Variante[]) {
  const unidad = variantes.flatMap((v) => v.escalas_precio.filter((e) => e.cantidad_min === 1).map((e) => Number(e.precio)));
  const volumen = variantes.flatMap((v) => v.escalas_precio.filter((e) => e.cantidad_min > 1));
  const mejor = volumen.sort((a, b) => Number(a.precio) - Number(b.precio))[0];
  return {
    desde: unidad.length ? Math.min(...unidad) : null,
    mayor: mejor ? { precio: Number(mejor.precio), desde: mejor.cantidad_min } : null,
  };
}
