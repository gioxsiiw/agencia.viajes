"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requerirSesion } from "@/lib/sesion";
import { numero, textoONulo } from "@/lib/formato";

function datosCotizacion(f: FormData) {
  return {
    destino: String(f.get("destino") ?? "").trim(),
    fecha_inicio: textoONulo(f.get("fecha_inicio")),
    fecha_fin: textoONulo(f.get("fecha_fin")),
    adultos: numero(f.get("adultos"), 1),
    menores: numero(f.get("menores"), 0),
    vigencia: textoONulo(f.get("vigencia")),
    notas: textoONulo(f.get("notas")),
  };
}

function datosServicio(f: FormData) {
  return {
    tipo: String(f.get("tipo") ?? "otro"),
    descripcion: String(f.get("descripcion") ?? "").trim(),
    proveedor_id: textoONulo(f.get("proveedor_id")),
    fecha: textoONulo(f.get("fecha")),
    cantidad: numero(f.get("cantidad"), 1) || 1,
    costo_unitario: numero(f.get("costo_unitario")),
    precio_unitario: numero(f.get("precio_unitario")),
  };
}

export async function crearCotizacion(f: FormData) {
  const { supabase } = await requerirSesion();
  const { data, error } = await supabase
    .from("cotizaciones")
    .insert({ ...datosCotizacion(f), cliente_id: String(f.get("cliente_id")) })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/cotizaciones");
  redirect(`/cotizaciones/${data.id}`);
}

export async function actualizarCotizacion(id: string, f: FormData) {
  const { supabase } = await requerirSesion();
  const { error } = await supabase.from("cotizaciones").update(datosCotizacion(f)).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/cotizaciones/${id}`);
}

export async function agregarServicio(cotizacionId: string, f: FormData) {
  const { supabase } = await requerirSesion();
  const { count } = await supabase.from("cotizacion_servicios").select("id", { count: "exact", head: true }).eq("cotizacion_id", cotizacionId);
  const { error } = await supabase.from("cotizacion_servicios").insert({ ...datosServicio(f), cotizacion_id: cotizacionId, orden: count ?? 0 });
  if (error) throw new Error(error.message);
  revalidatePath(`/cotizaciones/${cotizacionId}`);
}

export async function actualizarServicio(cotizacionId: string, servicioId: string, f: FormData) {
  const { supabase } = await requerirSesion();
  const { error } = await supabase.from("cotizacion_servicios").update(datosServicio(f)).eq("id", servicioId);
  if (error) throw new Error(error.message);
  revalidatePath(`/cotizaciones/${cotizacionId}`);
}

export async function eliminarServicio(cotizacionId: string, servicioId: string) {
  const { supabase } = await requerirSesion();
  await supabase.from("cotizacion_servicios").delete().eq("id", servicioId);
  revalidatePath(`/cotizaciones/${cotizacionId}`);
}

export async function cambiarEstado(id: string, estado: "borrador" | "enviada" | "rechazada") {
  const { supabase } = await requerirSesion();
  await supabase.from("cotizaciones").update({ estado }).eq("id", id);
  revalidatePath(`/cotizaciones/${id}`);
  revalidatePath("/cotizaciones");
}

export async function aceptarCotizacion(id: string) {
  const { supabase } = await requerirSesion();
  const { data, error } = await supabase.rpc("aceptar_cotizacion", { p_cotizacion: id });
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
  redirect(`/expedientes/${data}`);
}

export async function duplicarCotizacion(id: string) {
  const { supabase } = await requerirSesion();
  const { data, error } = await supabase.rpc("duplicar_cotizacion", { p_cotizacion: id });
  if (error) throw new Error(error.message);
  revalidatePath("/cotizaciones");
  redirect(`/cotizaciones/${data}`);
}
