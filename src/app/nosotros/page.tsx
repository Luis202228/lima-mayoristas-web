import type { Metadata } from "next";

export const metadata: Metadata = { title: "Nosotros" };

export default function Nosotros() {
  return (
    <div className="contenedor max-w-3xl py-10">
      <p className="text-xs font-bold uppercase tracking-widest text-marca">Desde 2020</p>
      <h1 className="mt-2 text-3xl font-bold">Fabricamos y distribuimos ropa de cama para el Perú</h1>
      <div className="mt-6 space-y-4 text-tinta-suave">
        <p>Lima Mayoristas es una empresa peruana dedicada a la fabricación, importación y distribución mayorista de ropa de cama y textiles para el hogar.</p>
        <p>Integramos el desarrollo de productos, el abastecimiento, la fabricación y la distribución nacional. Así ofrecemos calidad constante, stock real y precios directos de fábrica.</p>
        <p>Nuestras marcas: <b className="text-tinta">Lima Mayoristas</b> y <b className="text-tinta">Goldsun</b>.</p>
      </div>
    </div>
  );
}
