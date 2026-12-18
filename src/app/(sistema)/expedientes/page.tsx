import Link from "next/link";
import { Encabezado, Insignia, Tabla, Td } from "@/components/ui";
import { requerirSesion } from "@/lib/sesion";
import { dinero, ETIQUETAS, fecha, hoyISO } from "@/lib/formato";

const FILTROS = [["activos", "Próximos y en viaje"], ["terminado", "Terminados"], ["cancelado", "Cancelados"], ["todos", "Todos"]];

export default async function Expedientes({ searchParams }: PageProps<"/expedientes">) {
  const { ver = "activos", q } = await searchParams;
  const { supabase } = await requerirSesion();
  let consulta = supabase.from("v_expedientes").select("id, folio, cliente_nombre, destino, fecha_inicio, fecha_fin, estado, total, pagado, saldo, utilidad").order("fecha_inicio", { ascending: ver === "activos", nullsFirst: false }).limit(300);
  if (ver === "activos") consulta = consulta.in("estado", ["confirmado", "en_viaje"]);
  else if (ver !== "todos") consulta = consulta.eq("estado", String(ver));
  if (typeof q === "string" && q.trim()) {
    const t = q.trim().replace(/[%,()]/g, " ");
    consulta = consulta.or(`destino.ilike.%${t}%,cliente_nombre.ilike.%${t}%,folio.ilike.%${t}%`);
  }
  const { data } = await consulta;
  const hoy = hoyISO();

  return (
    <>
      <Encabezado titulo="Expedientes" subtitulo="Ventas confirmadas, ordenadas por fecha de salida. Se crean al aceptar una cotización." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {FILTROS.map(([v, t]) => (
          <Link key={v} href={`/expedientes?ver=${v}`} className={`rounded-full px-3 py-1 text-sm ${ver === v ? "bg-marca-600 text-white" : "border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"}`}>{t}</Link>
        ))}
        <form className="ml-auto">
          <input type="hidden" name="ver" value={String(ver)} />
          <input name="q" defaultValue={typeof q === "string" ? q : ""} placeholder="Buscar destino, cliente o folio…" className="w-64 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-marca-500" />
        </form>
      </div>
      <Tabla columnas={["Folio", "Cliente", "Destino", "Salida", "Estado", "Total", "Pagado", "Saldo"]} vacio="No hay expedientes aquí. Acepta una cotización para crear uno.">
        {(data ?? []).map((e) => (
          <tr key={e.id} className="hover:bg-stone-50">
            <Td><Link href={`/expedientes/${e.id}`} className="font-medium text-marca-700 hover:underline">{e.folio}</Link></Td>
            <Td>{e.cliente_nombre}</Td>
            <Td>{e.destino}</Td>
            <Td className={e.fecha_inicio && e.fecha_inicio < hoy && e.estado === "confirmado" ? "text-amber-700" : ""}>{fecha(e.fecha_inicio)}</Td>
            <Td><Insignia estado={e.estado}>{ETIQUETAS.estado_expediente[e.estado as keyof typeof ETIQUETAS.estado_expediente]}</Insignia></Td>
            <Td>{dinero(e.total)}</Td>
            <Td>{dinero(e.pagado)}</Td>
            <Td className={Number(e.saldo) > 0 ? "font-medium text-amber-700" : "text-emerald-700"}>{dinero(e.saldo)}</Td>
          </tr>
        ))}
      </Tabla>
    </>
  );
}
