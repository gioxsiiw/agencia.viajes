"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requerirSesion } from "@/lib/sesion";
import { textoONulo } from "@/lib/formato";

export async function guardarAgencia(f: FormData) {
  const { supabase, perfil } = await requerirSesion();
  await supabase.from("agencias").update({
    nombre: String(f.get("nombre") ?? "").trim(),
    telefono: textoONulo(f.get("telefono")),
    correo: textoONulo(f.get("correo")),
  }).eq("id", perfil.agencia_id);
  revalidatePath("/", "layout");
}

export async function guardarPerfil(f: FormData) {
  const { supabase, perfil } = await requerirSesion();
  await supabase.from("perfiles").update({ nombre: String(f.get("nombre") ?? "").trim() }).eq("id", perfil.id);
  revalidatePath("/", "layout");
}

export async function cambiarContrasena(f: FormData) {
  const { supabase } = await requerirSesion();
  const { error } = await supabase.auth.updateUser({ password: String(f.get("contrasena") ?? "") });
  redirect("/cuenta?" + (error ? "error=" + encodeURIComponent(error.message) : "ok=1"));
}
