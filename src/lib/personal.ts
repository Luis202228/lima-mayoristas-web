import "server-only";
import { redirect } from "next/navigation";
import { usuarioActual } from "./datos";
import type { Perfil } from "./tipos";

type Rol = Perfil["rol"];

/** Exige que el usuario sea personal con alguno de los roles indicados. La base de datos vuelve a validar cada acción. */
export async function exigirPersonal(roles: Rol[] = ["vendedor", "almacen", "produccion", "admin", "gerente"]) {
  const u = await usuarioActual();
  if (!u) redirect("/ingresar?siguiente=/admin");
  if (!u.perfil || !roles.includes(u.perfil.rol)) redirect("/admin/sin-permiso");
  return { ...u, perfil: u.perfil, rol: u.perfil.rol, veFinanzas: u.perfil.rol === "admin" || u.perfil.rol === "gerente" };
}
