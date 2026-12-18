import { redirect } from "next/navigation";
import { cache } from "react";
import { crearClienteServidor } from "@/lib/supabase/server";

export type Perfil = { id: string; agencia_id: string; nombre: string; rol: "duena" | "asesor"; agencias: { nombre: string } | null };

/** Cliente de Supabase + perfil del usuario. Redirige a /login si no hay sesión. */
export const requerirSesion = cache(async () => {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/login");
  const { data: perfil } = await supabase
    .from("perfiles")
    .select("id, agencia_id, nombre, rol, agencias(nombre)")
    .eq("id", uid)
    .single<Perfil>();
  if (!perfil) redirect("/login?error=sin-perfil");
  return { supabase, perfil };
});
