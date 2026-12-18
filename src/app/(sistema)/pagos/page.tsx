import Link from "next/link";
import { Encabezado, Tabla, Td } from "@/components/ui";
import { requerirSesion } from "@/lib/sesion";
import { dinero, ETIQUETAS, fecha, hoyISO } from "@/lib/formato";

export default async function Pagos({ searchParams }: PageProps<"/pagos">) {
  const sp = await searchParams;
  const desde = typeof sp.desde === "string" && sp.desde ? sp.desde : hoyISO().slice(0, 8) + "01";
  const hasta = typeof sp.hasta === "string" && sp.hasta ? sp.hasta : hoyISO();
  const { supabase } = await requerirSesion();
  const [{ data: entradas }, { data: salidas }, { data: porCobrar }] = await Promise.all([
    supabase.from("pagos_cliente").select("id, monto, fecha, metodo, referencia, expedientes(id, folio, destino, clientes(nombre))").gte("fecha", desde).lte("fecha", hasta).order("fecha", { ascending: false }),
    supabase.from("pagos_proveedor").select("id, monto, fecha, metodo, referencia, reservas(descripcion, proveedores(nombre), expedientes(id, folio))").gte("fecha", desde).lte("fecha", hasta).order("fecha", { ascending: false }),
    supabase.from("v_expedientes").select("id, folio, cliente_nombre, destino, fecha_inicio, total, pagado, saldo").gt("saldo", 0).neq("estado", "cancelado").order("fecha_inicio"),
  ]);
  const totalEntradas = (entradas ?? []).reduce((s, p) => s + Number(p.monto), 0);
  const totalSalidas = (salidas ?? []).reduce((s, p) => s + Number(p.monto), 0);
  const totalPorCobrar = (porCobrar ?? []).reduce((s, e) => s + Number(e.saldo), 0);

  type Rel<T> = T | T[] | null;
  const uno = <T,>(x: Rel<T>): T | null => (Array.isArray(x) ? x[0] ?? null : x);

  return (
    <>
      <Encabezado titulo="Pagos" subtitulo="Dinero que entra de clientes y sale a proveedores" />
      <form className="mb-4 flex flex-wrap items-end gap-2 text-sm">
        <label>Desde <input type="date" name="desde" defaultValue={desde} className="rounded-lg border border-stone-300 bg-white px-2 py-1.5" /></label>
        <label>Hasta <input type="date" name="hasta" defaultValue={hasta} className="rounded-lg border border-stone-300 bg-white px-2 py-1.5" /></label>
        <button className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 hover:bg-stone-50">Ver</button>
      </form>
      <div className="mb-6 grid grid-cols-3 gap-3">
        <Cifra titulo="Entró de clientes" valor={dinero(totalEntradas)} color="text-emerald-700" />
        <Cifra titulo="Salió a proveedores" valor={dinero(totalSalidas)} color="text-stone-900" />
        <Cifra titulo="Por cobrar (todos los expedientes)" valor={dinero(totalPorCobrar)} color="text-amber-700" />
      </div>

      <h2 className="mb-2 text-sm font-semibold text-stone-700">Saldos por cobrar</h2>
      <div className="mb-6">
        <Tabla columnas={["Expediente", "Cliente", "Salida", "Total", "Pagado", "Saldo"]} vacio="Nadie debe nada.">
          {(porCobrar ?? []).map((e) => (
            <tr key={e.id}>
              <Td><Link href={`/expedientes/${e.id}`} className="font-medium text-marca-700 hover:underline">{e.folio}</Link> <span className="text-stone-500">{e.destino}</span></Td>
              <Td>{e.cliente_nombre}</Td><Td>{fecha(e.fecha_inicio)}</Td><Td>{dinero(e.total)}</Td><Td>{dinero(e.pagado)}</Td>
              <Td className="font-medium text-amber-700">{dinero(e.saldo)}</Td>
            </tr>
          ))}
        </Tabla>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-stone-700">Pagos de clientes</h2>
          <Tabla columnas={["Fecha", "Cliente / expediente", "Método", "Monto"]} vacio="Sin pagos en el periodo.">
            {(entradas ?? []).map((p) => {
              const ex = uno(p.expedientes as Rel<{ id: string; folio: string; destino: string; clientes: Rel<{ nombre: string }> }>);
              return (
                <tr key={p.id}>
                  <Td>{fecha(p.fecha)}</Td>
                  <Td>{uno(ex?.clientes ?? null)?.nombre}<div className="text-xs"><Link href={`/expedientes/${ex?.id}`} className="text-marca-700 hover:underline">{ex?.folio}</Link> {p.referencia}</div></Td>
                  <Td>{ETIQUETAS.metodo_pago[p.metodo as keyof typeof ETIQUETAS.metodo_pago]}</Td>
                  <Td className="font-medium text-emerald-700">{dinero(p.monto)}</Td>
                </tr>
              );
            })}
          </Tabla>
        </div>
        <div>
          <h2 className="mb-2 text-sm font-semibold text-stone-700">Pagos a proveedores</h2>
          <Tabla columnas={["Fecha", "Proveedor / servicio", "Método", "Monto"]} vacio="Sin pagos en el periodo.">
            {(salidas ?? []).map((p) => {
              const r = uno(p.reservas as Rel<{ descripcion: string; proveedores: Rel<{ nombre: string }>; expedientes: Rel<{ id: string; folio: string }> }>);
              const ex = uno(r?.expedientes ?? null);
              return (
                <tr key={p.id}>
                  <Td>{fecha(p.fecha)}</Td>
                  <Td>{uno(r?.proveedores ?? null)?.nombre ?? "—"}<div className="text-xs text-stone-500">{r?.descripcion} · <Link href={`/expedientes/${ex?.id}`} className="text-marca-700 hover:underline">{ex?.folio}</Link></div></Td>
                  <Td>{ETIQUETAS.metodo_pago[p.metodo as keyof typeof ETIQUETAS.metodo_pago]}</Td>
                  <Td className="font-medium">{dinero(p.monto)}</Td>
                </tr>
              );
            })}
          </Tabla>
        </div>
      </div>
    </>
  );
}

function Cifra({ titulo, valor, color }: { titulo: string; valor: string; color: string }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="text-xs text-stone-500">{titulo}</div>
      <div className={`mt-1 text-xl font-semibold ${color}`}>{valor}</div>
    </div>
  );
}
