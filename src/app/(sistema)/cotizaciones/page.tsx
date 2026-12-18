import Link from "next/link";
import { BotonLink, Encabezado, Insignia, Tabla, Td } from "@/components/ui";
import { requerirSesion } from "@/lib/sesion";
import { dinero, ETIQUETAS, fecha } from "@/lib/formato";

const FILTROS = [["", "Todas"], ["borrador", "Borrador"], ["enviada", "Enviadas"], ["aceptada", "Aceptadas"], ["rechazada", "Rechazadas"]];

export default async function Cotizaciones({ searchParams }: PageProps<"/cotizaciones">) {
  const { estado, q } = await searchParams;
  const { supabase } = await requerirSesion();
  let consulta = supabase.from("v_cotizaciones").select("id, folio, version, destino, cliente_nombre, estado, fecha_inicio, precio_total, margen, margen_pct, creado_en").order("creado_en", { ascending: false }).limit(200);
  if (typeof estado === "string" && estado) consulta = consulta.eq("estado", estado);
  if (typeof q === "string" && q.trim()) {
    const t = q.trim().replace(/[%,()]/g, " ");
    consulta = consulta.or(`destino.ilike.%${t}%,cliente_nombre.ilike.%${t}%,folio.ilike.%${t}%`);
  }
  const { data } = await consulta;

  return (
    <>
      <Encabezado titulo="Cotizaciones" subtitulo="Propuestas a clientes con costo, precio y margen" acciones={<BotonLink href="/cotizaciones/nueva">+ Nueva cotización</BotonLink>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {FILTROS.map(([v, t]) => (
          <Link key={v} href={v ? `/cotizaciones?estado=${v}` : "/cotizaciones"}
            className={`rounded-full px-3 py-1 text-sm ${(estado ?? "") === v ? "bg-marca-600 text-white" : "bg-white text-stone-600 border border-stone-200 hover:bg-stone-50"}`}>
            {t}
          </Link>
        ))}
        <form className="ml-auto">
          {typeof estado === "string" && <input type="hidden" name="estado" value={estado} />}
          <input name="q" defaultValue={typeof q === "string" ? q : ""} placeholder="Buscar destino, cliente o folio…" className="w-64 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-marca-500" />
        </form>
      </div>
      <Tabla columnas={["Folio", "Cliente", "Destino", "Salida", "Estado", "Precio", "Margen"]} vacio="No hay cotizaciones.">
        {(data ?? []).map((c) => (
          <tr key={c.id} className="hover:bg-stone-50">
            <Td><Link href={`/cotizaciones/${c.id}`} className="font-medium text-marca-700 hover:underline">{c.folio}</Link>{c.version > 1 && <span className="text-xs text-stone-500"> v{c.version}</span>}</Td>
            <Td>{c.cliente_nombre}</Td>
            <Td>{c.destino}</Td>
            <Td>{fecha(c.fecha_inicio)}</Td>
            <Td><Insignia estado={c.estado}>{ETIQUETAS.estado_cotizacion[c.estado as keyof typeof ETIQUETAS.estado_cotizacion]}</Insignia></Td>
            <Td className="font-medium">{dinero(c.precio_total)}</Td>
            <Td className="text-stone-600">{dinero(c.margen)}{c.margen_pct != null && <span className="text-xs"> ({c.margen_pct}%)</span>}</Td>
          </tr>
        ))}
      </Tabla>
    </>
  );
}
