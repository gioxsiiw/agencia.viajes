"use server";

import { revalidatePath } from "next/cache";
import { requerirSesion } from "@/lib/sesion";
import { textoONulo } from "@/lib/formato";

export async function crearProveedor(f: FormData) {
  const { supabase } = await requerirSesion();
  const { error } = await supabase.from("proveedores").insert({
    nombre: String(f.get("nombre") ?? "").trim(),
    tipo: String(f.get("tipo") ?? "otro"),
    contacto: textoONulo(f.get("contacto")),
    telefono: textoONulo(f.get("telefono")),
    correo: textoONulo(f.get("correo")),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/proveedores");
}

export async function eliminarProveedor(id: string) {
  const { supabase } = await requerirSesion();
  await supabase.from("proveedores").delete().eq("id", id);
  revalidatePath("/proveedores");
}
