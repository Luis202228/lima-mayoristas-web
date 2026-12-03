"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type ItemCarrito = {
  variante_id: string;
  cantidad: number;
  // Datos solo para mostrar mientras se cotiza; el precio real lo calcula el servidor
  producto: string;
  variante: string;
  sku: string;
  slug: string;
  imagen?: string | null;
  minimo: number;
  multiplo: number;
};

type Contexto = {
  items: ItemCarrito[];
  listo: boolean;
  unidades: number;
  agregar: (item: ItemCarrito) => void;
  fijarCantidad: (varianteId: string, cantidad: number) => void;
  quitar: (varianteId: string) => void;
  vaciar: () => void;
  reemplazar: (items: ItemCarrito[]) => void;
};

const CLAVE = "lm_carrito_v2";
const CarritoCtx = createContext<Contexto | null>(null);

export function CarritoProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ItemCarrito[]>([]);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    try {
      const guardado = localStorage.getItem(CLAVE);
      // Lectura única del carrito guardado en el navegador (sistema externo)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (guardado) setItems(JSON.parse(guardado));
    } catch {
      /* sin almacenamiento */
    }
    setListo(true);
  }, []);

  useEffect(() => {
    if (!listo) return;
    try {
      localStorage.setItem(CLAVE, JSON.stringify(items));
    } catch {
      /* sin almacenamiento */
    }
  }, [items, listo]);

  const agregar = useCallback((item: ItemCarrito) => {
    setItems((prev) => {
      const existe = prev.find((i) => i.variante_id === item.variante_id);
      if (existe) return prev.map((i) => (i.variante_id === item.variante_id ? { ...i, cantidad: i.cantidad + item.cantidad } : i));
      return [...prev, item];
    });
  }, []);
  const fijarCantidad = useCallback((id: string, cantidad: number) => {
    setItems((prev) => (cantidad <= 0 ? prev.filter((i) => i.variante_id !== id) : prev.map((i) => (i.variante_id === id ? { ...i, cantidad } : i))));
  }, []);
  const quitar = useCallback((id: string) => setItems((prev) => prev.filter((i) => i.variante_id !== id)), []);
  const vaciar = useCallback(() => setItems([]), []);
  const reemplazar = useCallback((nuevos: ItemCarrito[]) => setItems(nuevos), []);

  const valor = useMemo(
    () => ({ items, listo, unidades: items.reduce((s, i) => s + i.cantidad, 0), agregar, fijarCantidad, quitar, vaciar, reemplazar }),
    [items, listo, agregar, fijarCantidad, quitar, vaciar, reemplazar],
  );
  return <CarritoCtx.Provider value={valor}>{children}</CarritoCtx.Provider>;
}

export function useCarrito() {
  const ctx = useContext(CarritoCtx);
  if (!ctx) throw new Error("useCarrito debe usarse dentro de CarritoProvider");
  return ctx;
}
