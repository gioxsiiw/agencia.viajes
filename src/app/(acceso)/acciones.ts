"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";

async function origen() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

export async function iniciarSesion(formData: FormData) {
  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("correo") ?? ""),
    password: String(formData.get("contrasena") ?? ""),
  });
  if (error) redirect("/login?error=" + encodeURIComponent("Correo o contraseña incorrectos"));
  redirect("/");
}

export async function registrarse(formData: FormData) {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.auth.signUp({
    email: String(formData.get("correo") ?? ""),
    password: String(formData.get("contrasena") ?? ""),
    options: {
      emailRedirectTo: `${await origen()}/auth/confirmar`,
      data: {
        nombre: String(formData.get("nombre") ?? ""),
        agencia_nombre: String(formData.get("agencia") ?? ""),
      },
    },
  });
  if (error) redirect("/registro?error=" + encodeURIComponent(error.message));
  if (!data.session) redirect("/login?aviso=" + encodeURIComponent("Te enviamos un correo para confirmar tu cuenta."));
  redirect("/");
}

export async function recuperarContrasena(formData: FormData) {
  const supabase = await crearClienteServidor();
  await supabase.auth.resetPasswordForEmail(String(formData.get("correo") ?? ""), {
    redirectTo: `${await origen()}/auth/confirmar?siguiente=/cuenta`,
  });
  redirect("/recuperar?enviado=1");
}

export async function cerrarSesion() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/login");
}
