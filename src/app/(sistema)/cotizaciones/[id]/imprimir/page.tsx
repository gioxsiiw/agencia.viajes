import Link from "next/link";
import { notFound } from "next/navigation";
import { BotonImprimir } from "@/components/boton-imprimir";
import { requerirSesion } from "@/lib/sesion";
import { dinero, ETIQUETAS, fecha } from "@/lib/formato";

export default async function ImprimirCotizacion({ params }: PageProps<"/cotizaciones/[id]/imprimir">) {
  const { id } = await params;
  const { supabase, perfil } = await requerirSesion();
  const [{ data: c }, { data: servicios }, { data: agencia }] = await Promise.all([
    supabase.from("v_cotizaciones").select("*").eq("id", id).maybeSingle(),
    supabase.from("cotizacion_servicios").select("tipo, descripcion, fecha, cantidad, precio_unitario").eq("cotizacion_id", id).order("orden").order("creado_en"),
    supabase.from("agencias").select("nombre, telefono, correo").eq("id", perfil.agencia_id).single(),
  ]);
  if (!c) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <div className="no-imprimir mb-4 flex justify-between">
        <Link href={`/cotizaciones/${id}`} className="text-sm text-marca-700 hover:underline">← Volver al editor</Link>
        <BotonImprimir />
      </div>
      <article className="rounded-xl bg-white p-10 shadow-sm print:p-0 print:shadow-none">
        <header className="flex items-start justify-between border-b-2 border-marca-600 pb-5">
          <div>
            <div className="text-2xl font-semibold text-marca-700">{agencia?.nombre}</div>
            <div className="text-sm text-stone-500">{[agencia?.telefono, agencia?.correo].filter(Boolean).join(" · ")}</div>
          </div>
          <div className="text-right text-sm">
            <div className="font-semibold">Cotización {c.folio}{c.version > 1 ? `-v${c.version}` : ""}</div>
            <div className="text-stone-500">{fecha(c.creado_en)}</div>
            {c.vigencia && <div className="text-stone-500">Vigente hasta {fecha(c.vigencia)}</div>}
          </div>
        </header>
        <section className="mt-6 grid grid-cols-2 gap-4 text-sm">
          <div><div className="text-stone-500">Cliente</div><div className="font-medium">{c.cliente_nombre}</div></div>
          <div><div className="text-stone-500">Destino</div><div className="font-medium">{c.destino}</div></div>
          <div><div className="text-stone-500">Fechas</div><div className="font-medium">{fecha(c.fecha_inicio)} al {fecha(c.fecha_fin)}</div></div>
          <div><div className="text-stone-500">Pasajeros</div><div className="font-medium">{c.adultos} adultos{c.menores ? `, ${c.menores} menores` : ""}</div></div>
        </section>
        <table className="mt-8 w-full text-sm">
          <thead className="border-b border-stone-300 text-left text-xs uppercase text-stone-500">
            <tr><th className="py-2">Servicio</th><th className="py-2">Fecha</th><th className="py-2 text-right">Cant.</th><th className="py-2 text-right">Importe</th></tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {(servicios ?? []).map((s, i) => (
              <tr key={i}>
                <td className="py-2"><span className="text-stone-500">{ETIQUETAS.tipo_servicio[s.tipo as keyof typeof ETIQUETAS.tipo_servicio]} · </span>{s.descripcion}</td>
                <td className="py-2">{fecha(s.fecha)}</td>
                <td className="py-2 text-right">{Number(s.cantidad)}</td>
                <td className="py-2 text-right">{dinero(Number(s.cantidad) * Number(s.precio_unitario))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-stone-800 text-base font-semibold"><td colSpan={3} className="py-3">Total</td><td className="py-3 text-right">{dinero(c.precio_total)} MXN</td></tr>
          </tfoot>
        </table>
        {c.notas && <section className="mt-6 whitespace-pre-line rounded-lg bg-stone-50 p-4 text-sm text-stone-700">{c.notas}</section>}
        <p className="mt-8 text-xs text-stone-500">Precios sujetos a disponibilidad hasta confirmar la reservación con anticipo.</p>
      </article>
    </div>
  );
}
