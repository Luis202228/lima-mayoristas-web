import Link from "next/link";

export const metadata = { title: "Sin permiso" };

export default function SinPermiso() {
  return (
    <div className="tarjeta p-8 text-center">
      <h1 className="text-xl font-bold">Tu usuario no tiene permiso para esta sección</h1>
      <p className="mt-2 text-tinta-suave">Si lo necesitas, pide a gerencia que cambie tu rol.</p>
      <Link href="/admin" className="btn-primario mt-6">Volver al resumen</Link>
    </div>
  );
}
