"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requerirSesion } from "@/lib/sesion";
import { textoONulo } from "@/lib/formato";

function datosCliente(f: FormData) {
  return {
    nombre: String(f.get("nombre") ?? "").trim(),
    telefono: textoONulo(f.get("telefono")),
    correo: textoONulo(f.get("correo")),
    fecha_nacimiento: textoONulo(f.get("fecha_nacimiento")),
    canal_origen: textoONulo(f.get("canal_origen")),
    notas: textoONulo(f.get("notas")),
  };
}

export async function crearCliente(f: FormData) {
  const { supabase } = await requerirSesion();
  const { data, error } = await supabase.from("clientes").insert(datosCliente(f)).select("id").single();
  if (error) throw new Error(error.message);
  // El cliente también viaja: se registra como primer pasajero.
  const d = datosCliente(f);
  await supabase.from("pasajeros").insert({ cliente_id: data.id, nombre: d.nombre, fecha_nacimiento: d.fecha_nacimiento });
  revalidatePath("/clientes");
  redirect(`/clientes/${data.id}`);
}

export async function actualizarCliente(id: string, f: FormData) {
  const { supabase } = await requerirSesion();
  const { error } = await supabase.from("clientes").update(datosCliente(f)).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/clientes/${id}`);
}

export async function agregarPasajero(clienteId: string, f: FormData) {
  const { supabase } = await requerirSesion();
  const { error } = await supabase.from("pasajeros").insert({
    cliente_id: clienteId,
    nombre: String(f.get("nombre") ?? "").trim(),
    fecha_nacimiento: textoONulo(f.get("fecha_nacimiento")),
    pasaporte_numero: textoONulo(f.get("pasaporte_numero")),
    pasaporte_vence: textoONulo(f.get("pasaporte_vence")),
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/clientes/${clienteId}`);
}

export async function eliminarPasajero(clienteId: string, pasajeroId: string) {
  const { supabase } = await requerirSesion();
  await supabase.from("pasajeros").delete().eq("id", pasajeroId);
  revalidatePath(`/clientes/${clienteId}`);
}
