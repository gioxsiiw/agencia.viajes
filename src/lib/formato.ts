const mxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

export function dinero(n: number | string | null | undefined) {
  return mxn.format(Number(n ?? 0));
}

export function fecha(f: string | null | undefined) {
  if (!f) return "—";
  const [a, m, d] = f.slice(0, 10).split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
}

export function hoyISO(desplazamientoDias = 0) {
  const d = new Date();
  d.setDate(d.getDate() + desplazamientoDias);
  const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export function textoONulo(v: FormDataEntryValue | null) {
  const s = (v ?? "").toString().trim();
  return s === "" ? null : s;
}

export function numero(v: FormDataEntryValue | null, def = 0) {
  const n = Number((v ?? "").toString().replace(/,/g, ""));
  return Number.isFinite(n) ? n : def;
}

export const ETIQUETAS = {
  tipo_servicio: { vuelo: "Vuelo", hotel: "Hotel", traslado: "Traslado", tour: "Tour", seguro: "Seguro", otro: "Otro" },
  tipo_proveedor: { aerolinea: "Aerolínea", hotel: "Hotel", operador: "Operador", transporte: "Transporte", seguro: "Seguro", otro: "Otro" },
  estado_cotizacion: { borrador: "Borrador", enviada: "Enviada", aceptada: "Aceptada", rechazada: "Rechazada" },
  estado_expediente: { confirmado: "Confirmado", en_viaje: "En viaje", terminado: "Terminado", cancelado: "Cancelado" },
  estado_reserva: { pendiente: "Pendiente", confirmada: "Confirmada", cancelada: "Cancelada" },
  metodo_pago: { efectivo: "Efectivo", transferencia: "Transferencia", tarjeta: "Tarjeta", otro: "Otro" },
  rol: { duena: "Dueña", asesor: "Asesor" },
} as const;

export const CANALES = ["WhatsApp", "Facebook", "Instagram", "Teléfono", "Recomendación", "En persona", "Página web", "Otro"];
