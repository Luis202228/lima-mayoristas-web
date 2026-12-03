import Link from "next/link";

export default function NoEncontrado() {
  return (
    <div className="contenedor py-20 text-center">
      <h1 className="text-3xl font-bold">No encontramos esta página</h1>
      <p className="mt-2 text-tinta-suave">Puede que el producto ya no esté disponible.</p>
      <Link href="/catalogo" className="btn-primario mt-6">Ir al catálogo</Link>
    </div>
  );
}
