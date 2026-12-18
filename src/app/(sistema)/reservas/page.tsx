import Link from "next/link";
import { Encabezado, Insignia, Tabla, Td } from "@/components/ui";
import { requerirSesion } from "@/lib/sesion";
import { dinero, ETIQUETAS, fecha, hoyISO } from "@/lib/formato";

const FILTROS = [["", "Todas por pagar"], ["7", "Vencen en 7 días"], ["pendiente", "Sin confirmar"]];

export default async function Reservas({ searchParams }: PageProps<"/reservas">) {
  const { vence, estado } = await searchParams;
  const filtro = typeof vence === "string" ? vence : typeof estado === "string" ? estado : "";
  const { supabase } = await requerirSesion();
  let consulta = supabase.from("v_reservas").select("*").neq("estado", "cancelada").order("fecha_limite_pago", { nullsFirst: false }).limit(300);
  if (filtro === "pendiente") consulta = consulta.eq("estado", "pendiente");
  else {
    consulta = consulta.gt("saldo", 0);
    if (filtro === "7") consulta = consulta.lte("fecha_limite_pago", hoyISO(7));
  }
  const { data } = await consulta;
  const hoy = hoyISO();
  const total = (data ?? []).reduce((s, r) => s + Number(r.saldo), 0);

  return (
    <>
      <Encabezado titulo="Reservas" subtitulo={`Servicios apartados con proveedores · ${dinero(total)} por pagar en esta vista`} />
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTROS.map(([v, t]) => (
          <Link key={v} href={v === "7" ? "/reservas?vence=7" : v ? `/reservas?estado=${v}` : "/reservas"}
            className={`rounded-full px-3 py-1 text-sm ${filtro === v ? "bg-marca-600 text-white" : "border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"}`}>{t}</Link>
        ))}
      </div>
      <Tabla columnas={["Límite de pago", "Servicio", "Proveedor", "Expediente", "Localizador", "Estado", "Costo", "Por pagar"]} vacio="Nada pendiente.">
        {(data ?? []).map((r) => (
          <tr key={r.id} className="hover:bg-stone-50">
            <Td className={r.fecha_limite_pago && r.fecha_limite_pago < hoy ? "font-medium text-red-700" : ""}>{fecha(r.fecha_limite_pago)}</Td>
            <Td>{r.descripcion}<div className="text-xs text-stone-500">{ETIQUETAS.tipo_servicio[r.tipo as keyof typeof ETIQUETAS.tipo_servicio]} · {fecha(r.fecha_servicio)}</div></Td>
            <Td>{r.proveedor_nombre ?? "—"}</Td>
            <Td><Link href={`/expedientes/${r.expediente_id}`} className="text-marca-700 hover:underline">{r.expediente_folio}</Link><div className="text-xs text-stone-500">{r.destino}</div></Td>
            <Td>{r.localizador ?? "—"}</Td>
            <Td><Insignia estado={r.estado}>{ETIQUETAS.estado_reserva[r.estado as keyof typeof ETIQUETAS.estado_reserva]}</Insignia></Td>
            <Td>{dinero(r.costo)}</Td>
            <Td className="font-medium">{dinero(r.saldo)}</Td>
          </tr>
        ))}
      </Tabla>
    </>
  );
}
