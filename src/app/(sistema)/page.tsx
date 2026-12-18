import Link from "next/link";
import { Encabezado, Insignia, Tarjeta } from "@/components/ui";
import { requerirSesion } from "@/lib/sesion";
import { dinero, ETIQUETAS, fecha, hoyISO } from "@/lib/formato";

export default async function Tablero() {
  const { supabase, perfil } = await requerirSesion();
  const hoy = hoyISO();
  const en30 = hoyISO(30);
  const en7 = hoyISO(7);
  const inicioMes = hoy.slice(0, 8) + "01";

  const [ventas, abiertas, porCobrar, salidas, limites] = await Promise.all([
    supabase.from("expedientes").select("total").gte("creado_en", inicioMes).neq("estado", "cancelado"),
    supabase.from("v_cotizaciones").select("id, folio, destino, cliente_nombre, precio_total, estado, vigencia").in("estado", ["borrador", "enviada"]).order("creado_en", { ascending: false }),
    supabase.from("v_expedientes").select("id, folio, cliente_nombre, destino, saldo, fecha_inicio").gt("saldo", 0).neq("estado", "cancelado").order("fecha_inicio", { ascending: true }),
    supabase.from("v_expedientes").select("id, folio, cliente_nombre, destino, fecha_inicio, saldo, estado").gte("fecha_inicio", hoy).lte("fecha_inicio", en30).neq("estado", "cancelado").order("fecha_inicio"),
    supabase.from("v_reservas").select("id, expediente_id, expediente_folio, descripcion, proveedor_nombre, saldo, fecha_limite_pago").lte("fecha_limite_pago", en7).gt("saldo", 0).neq("estado", "cancelada").order("fecha_limite_pago"),
  ]);

  const totalVentas = (ventas.data ?? []).reduce((s, e) => s + Number(e.total), 0);
  const totalAbiertas = (abiertas.data ?? []).reduce((s, c) => s + Number(c.precio_total), 0);
  const totalPorCobrar = (porCobrar.data ?? []).reduce((s, e) => s + Number(e.saldo), 0);
  const totalLimites = (limites.data ?? []).reduce((s, r) => s + Number(r.saldo), 0);
  const mes = new Date().toLocaleDateString("es-MX", { month: "long" });

  const indicadores = [
    { titulo: `Ventas de ${mes}`, valor: dinero(totalVentas), detalle: `${ventas.data?.length ?? 0} expedientes`, href: "/expedientes" },
    { titulo: "Cotizaciones abiertas", valor: String(abiertas.data?.length ?? 0), detalle: `${dinero(totalAbiertas)} en juego`, href: "/cotizaciones" },
    { titulo: "Por cobrar a clientes", valor: dinero(totalPorCobrar), detalle: `${porCobrar.data?.length ?? 0} expedientes con saldo`, href: "/pagos" },
    { titulo: "Pagar a proveedores (7 días)", valor: dinero(totalLimites), detalle: `${limites.data?.length ?? 0} reservas`, href: "/reservas?vence=7" },
  ];

  return (
    <>
      <Encabezado titulo={`Hola, ${perfil.nombre.split(" ")[0]}`} subtitulo={new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {indicadores.map((i) => (
          <Link key={i.titulo} href={i.href} className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm transition hover:border-marca-200">
            <div className="text-xs text-stone-500">{i.titulo}</div>
            <div className="mt-1 text-xl font-semibold text-stone-900 md:text-2xl">{i.valor}</div>
            <div className="mt-1 text-xs text-stone-500">{i.detalle}</div>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Salidas de los próximos 30 días">
          <Lista vacio="No hay salidas próximas.">
            {(salidas.data ?? []).map((e) => (
              <Fila key={e.id} href={`/expedientes/${e.id}`} izq={<><b>{e.cliente_nombre}</b> · {e.destino}<div className="text-xs text-stone-500">{e.folio}</div></>}
                der={<><div className="font-medium">{fecha(e.fecha_inicio)}</div>{Number(e.saldo) > 0 && <div className="text-xs text-amber-700">Saldo {dinero(e.saldo)}</div>}</>} />
            ))}
          </Lista>
        </Tarjeta>

        <Tarjeta titulo="Pagos a proveedores que vencen esta semana">
          <Lista vacio="Nada vence esta semana.">
            {(limites.data ?? []).map((r) => (
              <Fila key={r.id} href={`/expedientes/${r.expediente_id}`} izq={<><b>{r.proveedor_nombre ?? "Sin proveedor"}</b> · {r.descripcion}<div className="text-xs text-stone-500">{r.expediente_folio}</div></>}
                der={<><div className={`font-medium ${r.fecha_limite_pago! < hoy ? "text-red-700" : ""}`}>{fecha(r.fecha_limite_pago)}</div><div className="text-xs">{dinero(r.saldo)}</div></>} />
            ))}
          </Lista>
        </Tarjeta>

        <Tarjeta titulo="Cobros pendientes">
          <Lista vacio="Todo cobrado.">
            {(porCobrar.data ?? []).slice(0, 8).map((e) => (
              <Fila key={e.id} href={`/expedientes/${e.id}`} izq={<><b>{e.cliente_nombre}</b> · {e.destino}<div className="text-xs text-stone-500">{e.folio} · sale {fecha(e.fecha_inicio)}</div></>}
                der={<div className="font-medium text-amber-700">{dinero(e.saldo)}</div>} />
            ))}
          </Lista>
        </Tarjeta>

        <Tarjeta titulo="Cotizaciones abiertas">
          <Lista vacio="No hay cotizaciones abiertas.">
            {(abiertas.data ?? []).slice(0, 8).map((c) => (
              <Fila key={c.id} href={`/cotizaciones/${c.id}`} izq={<><b>{c.cliente_nombre}</b> · {c.destino}<div className="text-xs text-stone-500">{c.folio}{c.vigencia ? ` · vigente hasta ${fecha(c.vigencia)}` : ""}</div></>}
                der={<><div className="font-medium">{dinero(c.precio_total)}</div><Insignia estado={c.estado}>{ETIQUETAS.estado_cotizacion[c.estado as keyof typeof ETIQUETAS.estado_cotizacion]}</Insignia></>} />
            ))}
          </Lista>
        </Tarjeta>
      </div>
    </>
  );
}

function Lista({ children, vacio }: { children: React.ReactNode[]; vacio: string }) {
  if (!children.length) return <p className="py-4 text-center text-sm text-stone-400">{vacio}</p>;
  return <ul className="-my-2 divide-y divide-stone-100">{children}</ul>;
}

function Fila({ href, izq, der }: { href: string; izq: React.ReactNode; der: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex items-start justify-between gap-3 py-2 text-sm hover:text-marca-700">
        <div className="min-w-0">{izq}</div>
        <div className="shrink-0 text-right">{der}</div>
      </Link>
    </li>
  );
}
