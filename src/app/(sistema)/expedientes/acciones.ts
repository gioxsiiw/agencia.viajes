"use server";

import { revalidatePath } from "next/cache";
import { requerirSesion } from "@/lib/sesion";
import { numero, textoONulo } from "@/lib/formato";

const refrescar = (id: string) => {
  revalidatePath(`/expedientes/${id}`);
  revalidatePath("/", "layout");
};

export async function cambiarEstadoExpediente(id: string, f: FormData) {
  const { supabase } = await requerirSesion();
  await supabase.from("expedientes").update({ estado: String(f.get("estado")), notas: textoONulo(f.get("notas")) }).eq("id", id);
  refrescar(id);
}

export async function agregarReserva(expedienteId: string, f: FormData) {
  const { supabase } = await requerirSesion();
  const { error } = await supabase.from("reservas").insert({
    expediente_id: expedienteId,
    tipo: String(f.get("tipo") ?? "otro"),
    descripcion: String(f.get("descripcion") ?? "").trim(),
    proveedor_id: textoONulo(f.get("proveedor_id")),
    costo: numero(f.get("costo")),
    fecha_servicio: textoONulo(f.get("fecha_servicio")),
    fecha_limite_pago: textoONulo(f.get("fecha_limite_pago")),
  });
  if (error) throw new Error(error.message);
  refrescar(expedienteId);
}

export async function actualizarReserva(expedienteId: string, reservaId: string, f: FormData) {
  const { supabase } = await requerirSesion();
  const { error } = await supabase.from("reservas").update({
    proveedor_id: textoONulo(f.get("proveedor_id")),
    localizador: textoONulo(f.get("localizador")),
    estado: String(f.get("estado") ?? "pendiente"),
    costo: numero(f.get("costo")),
    fecha_servicio: textoONulo(f.get("fecha_servicio")),
    fecha_limite_pago: textoONulo(f.get("fecha_limite_pago")),
  }).eq("id", reservaId);
  if (error) throw new Error(error.message);
  refrescar(expedienteId);
}

export async function registrarPagoCliente(expedienteId: string, f: FormData) {
  const { supabase } = await requerirSesion();
  const { error } = await supabase.from("pagos_cliente").insert({
    expediente_id: expedienteId,
    monto: numero(f.get("monto")),
    fecha: textoONulo(f.get("fecha")) ?? undefined,
    metodo: String(f.get("metodo") ?? "transferencia"),
    referencia: textoONulo(f.get("referencia")),
  });
  if (error) throw new Error(error.message);
  refrescar(expedienteId);
}

export async function registrarPagoProveedor(expedienteId: string, f: FormData) {
  const { supabase } = await requerirSesion();
  const { error } = await supabase.from("pagos_proveedor").insert({
    reserva_id: String(f.get("reserva_id")),
    monto: numero(f.get("monto")),
    fecha: textoONulo(f.get("fecha")) ?? undefined,
    metodo: String(f.get("metodo") ?? "transferencia"),
    referencia: textoONulo(f.get("referencia")),
  });
  if (error) throw new Error(error.message.includes("row-level") ? "Solo la dueña puede registrar pagos a proveedores." : error.message);
  refrescar(expedienteId);
}

export async function eliminarPagoCliente(expedienteId: string, pagoId: string) {
  const { supabase } = await requerirSesion();
  await supabase.from("pagos_cliente").delete().eq("id", pagoId);
  refrescar(expedienteId);
}

export async function eliminarPagoProveedor(expedienteId: string, pagoId: string) {
  const { supabase } = await requerirSesion();
  await supabase.from("pagos_proveedor").delete().eq("id", pagoId);
  refrescar(expedienteId);
}
