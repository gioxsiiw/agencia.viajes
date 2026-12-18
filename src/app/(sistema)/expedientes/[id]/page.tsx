import Link from "next/link";
import { notFound } from "next/navigation";
import { AreaTexto, Boton, Campo, Dato, Encabezado, Insignia, Selector, Tarjeta } from "@/components/ui";
import { requerirSesion } from "@/lib/sesion";
import { dinero, ETIQUETAS, fecha, hoyISO } from "@/lib/formato";
import {
  actualizarReserva, agregarReserva, cambiarEstadoExpediente, eliminarPagoCliente,
  eliminarPagoProveedor, registrarPagoCliente, registrarPagoProveedor,
} from "../acciones";

const celda = "w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 text-sm hover:border-stone-200 focus:border-marca-500 focus:bg-white outline-none";

export default async function DetalleExpediente({ params }: PageProps<"/expedientes/[id]">) {
  const { id } = await params;
  const { supabase, perfil } = await requerirSesion();
  const [{ data: e }, { data: reservas }, { data: pagosCliente }, { data: pagosProv }, { data: pasajeros }, { data: proveedores }] = await Promise.all([
    supabase.from("v_expedientes").select("*").eq("id", id).maybeSingle(),
    supabase.from("v_reservas").select("*").eq("expediente_id", id).order("fecha_servicio", { nullsFirst: false }).order("creado_en"),
    supabase.from("pagos_cliente").select("*").eq("expediente_id", id).order("fecha"),
    supabase.from("pagos_proveedor").select("*, reservas!inner(expediente_id, descripcion)").eq("reservas.expediente_id", id).order("fecha"),
    supabase.from("expediente_pasajeros").select("pasajeros(id, nombre, fecha_nacimiento, pasaporte_numero, pasaporte_vence)").eq("expediente_id", id),
    supabase.from("proveedores").select("id, nombre").order("nombre"),
  ]);
  if (!e) notFound();
  const esDuena = perfil.rol === "duena";
  const hoy = hoyISO();
  const opcionesProv: [string, string][] = (proveedores ?? []).map((p) => [p.id, p.nombre]);
  const porcentajePagado = Number(e.total) > 0 ? Math.min(100, Math.round((Number(e.pagado) / Number(e.total)) * 100)) : 0;

  return (
    <>
      <Encabezado
        titulo={<>{e.folio} <span className="text-base font-normal text-stone-500">· {e.destino}</span></>}
        subtitulo={<>
          <Link href={`/clientes/${e.cliente_id}`} className="text-marca-700 hover:underline">{e.cliente_nombre}</Link>
          {" · "}{fecha(e.fecha_inicio)} – {fecha(e.fecha_fin)}{" · "}
          <Insignia estado={e.estado}>{ETIQUETAS.estado_expediente[e.estado as keyof typeof ETIQUETAS.estado_expediente]}</Insignia>
          {e.cotizacion_id && <> · <Link href={`/cotizaciones/${e.cotizacion_id}`} className="text-marca-700 hover:underline">ver cotización</Link></>}
        </>}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Resumen titulo="Total de la venta" valor={dinero(e.total)} />
        <Resumen titulo="Pagado por el cliente" valor={dinero(e.pagado)} extra={<div className="mt-2 h-1.5 rounded-full bg-stone-100"><div className="h-1.5 rounded-full bg-marca-500" style={{ width: `${porcentajePagado}%` }} /></div>} />
        <Resumen titulo="Saldo del cliente" valor={dinero(e.saldo)} alerta={Number(e.saldo) > 0} />
        <Resumen titulo="Utilidad estimada" valor={dinero(e.utilidad)} detalle={`Proveedores: ${dinero(e.pagado_proveedores)} de ${dinero(e.costo_proveedores)} pagado`} />
      </div>

      <Tarjeta titulo="Reservas con proveedores" className="mb-4">
        <div className="-mx-5 -mt-5 overflow-x-auto">
          <table className="w-full min-w-[1100px] text-sm">
            <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-3 py-2 font-medium">Servicio</th><th className="px-3 py-2 font-medium">Proveedor</th><th className="px-3 py-2 font-medium">Localizador</th>
                <th className="px-3 py-2 font-medium">Estado</th><th className="px-3 py-2 font-medium w-28">Costo</th><th className="px-3 py-2 font-medium">Fecha servicio</th>
                <th className="px-3 py-2 font-medium">Límite de pago</th><th className="px-3 py-2 font-medium text-right">Por pagar</th><th></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {(reservas ?? []).map((r) => {
                const fid = `r-${r.id}`;
                const vencida = r.fecha_limite_pago && r.fecha_limite_pago < hoy && Number(r.saldo) > 0 && r.estado !== "cancelada";
                return (
                  <tr key={r.id} className={r.estado === "cancelada" ? "opacity-50" : ""}>
                    <td className="px-3 py-1.5"><div className="font-medium">{r.descripcion}</div><div className="text-xs text-stone-500">{ETIQUETAS.tipo_servicio[r.tipo as keyof typeof ETIQUETAS.tipo_servicio]}</div></td>
                    <td className="px-2 py-1.5 min-w-[9rem]"><select form={fid} name="proveedor_id" defaultValue={r.proveedor_id ?? ""} className={celda}><option value="">—</option>{opcionesProv.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></td>
                    <td className="px-2 py-1.5"><input form={fid} name="localizador" defaultValue={r.localizador ?? ""} placeholder="ABC123" className={celda} /></td>
                    <td className="px-2 py-1.5 min-w-[8.5rem]"><select form={fid} name="estado" defaultValue={r.estado} className={celda}>{Object.entries(ETIQUETAS.estado_reserva).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></td>
                    <td className="px-2 py-1.5"><input form={fid} name="costo" type="number" step="0.01" min="0" defaultValue={r.costo} className={celda} /></td>
                    <td className="px-2 py-1.5"><input form={fid} name="fecha_servicio" type="date" defaultValue={r.fecha_servicio ?? ""} className={celda} /></td>
                    <td className="px-2 py-1.5"><input form={fid} name="fecha_limite_pago" type="date" defaultValue={r.fecha_limite_pago ?? ""} className={`${celda} ${vencida ? "text-red-700 font-medium" : ""}`} /></td>
                    <td className="px-3 py-1.5 text-right">{Number(r.saldo) > 0 ? dinero(r.saldo) : <span className="text-emerald-700">Pagado</span>}</td>
                    <td className="px-3 py-1.5"><form id={fid} action={actualizarReserva.bind(null, id, r.id)}><button className="text-xs text-marca-700 hover:underline">Guardar</button></form></td>
                  </tr>
                );
              })}
              {!reservas?.length && <tr><td colSpan={9} className="px-4 py-8 text-center text-stone-400">Sin reservas.</td></tr>}
            </tbody>
          </table>
        </div>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-marca-700">+ Agregar otra reserva</summary>
          <form action={agregarReserva.bind(null, id)} className="mt-3 grid items-end gap-2 sm:grid-cols-4 lg:grid-cols-7">
            <Selector etiqueta="Tipo" name="tipo" opciones={ETIQUETAS.tipo_servicio} />
            <Campo etiqueta="Descripción" name="descripcion" required className="lg:col-span-2" />
            <Selector etiqueta="Proveedor" name="proveedor_id" vacio="—" opciones={opcionesProv} />
            <Campo etiqueta="Costo" name="costo" type="number" step="0.01" min="0" required />
            <Campo etiqueta="Fecha servicio" name="fecha_servicio" type="date" />
            <Campo etiqueta="Límite de pago" name="fecha_limite_pago" type="date" />
            <Boton variante="secundario" className="sm:justify-self-start">Agregar</Boton>
          </form>
        </details>
      </Tarjeta>

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Pagos del cliente">
          <ListaPagos pagos={pagosCliente ?? []} quitar={(pid) => eliminarPagoCliente.bind(null, id, pid)} />
          <form action={registrarPagoCliente.bind(null, id)} className="mt-4 grid items-end gap-2 border-t border-stone-100 pt-4 sm:grid-cols-2">
            <Campo etiqueta="Monto" name="monto" type="number" step="0.01" min="0.01" required defaultValue={Number(e.saldo) > 0 ? Number(e.saldo) : undefined} />
            <Campo etiqueta="Fecha" name="fecha" type="date" defaultValue={hoy} />
            <Selector etiqueta="Método" name="metodo" opciones={ETIQUETAS.metodo_pago} defaultValue="transferencia" />
            <Campo etiqueta="Referencia" name="referencia" placeholder="Folio de transferencia, recibo…" />
            <Boton className="sm:col-span-2 sm:justify-self-start">Registrar pago</Boton>
          </form>
        </Tarjeta>

        <Tarjeta titulo="Pagos a proveedores">
          <ListaPagos pagos={(pagosProv ?? []).map((p) => ({ ...p, detalle: (p.reservas as unknown as { descripcion: string } | null)?.descripcion }))} quitar={esDuena ? (pid) => eliminarPagoProveedor.bind(null, id, pid) : undefined} />
          {esDuena ? (
            <form action={registrarPagoProveedor.bind(null, id)} className="mt-4 grid items-end gap-2 border-t border-stone-100 pt-4 sm:grid-cols-2">
              <Selector etiqueta="Reserva" name="reserva_id" required className="sm:col-span-2"
                opciones={(reservas ?? []).filter((r) => r.estado !== "cancelada" && Number(r.saldo) > 0).map((r): [string, string] => [r.id, `${r.descripcion}${r.proveedor_nombre ? " · " + r.proveedor_nombre : ""} (por pagar ${dinero(r.saldo)})`])} />
              <Campo etiqueta="Monto" name="monto" type="number" step="0.01" min="0.01" required />
              <Campo etiqueta="Fecha" name="fecha" type="date" defaultValue={hoy} />
              <Selector etiqueta="Método" name="metodo" opciones={ETIQUETAS.metodo_pago} defaultValue="transferencia" />
              <Campo etiqueta="Referencia" name="referencia" />
              <Boton className="sm:col-span-2 sm:justify-self-start">Registrar pago a proveedor</Boton>
            </form>
          ) : (
            <p className="mt-3 text-xs text-stone-500">Solo la dueña registra pagos a proveedores.</p>
          )}
        </Tarjeta>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Pasajeros">
          <ul className="divide-y divide-stone-100 text-sm">
            {(pasajeros ?? []).map((x) => x.pasajeros as unknown as Pax).filter(Boolean).map((p) => (
              <li key={p.id} className="flex justify-between py-2">
                <span className="font-medium">{p.nombre}</span>
                <span className="text-stone-500">Pasaporte {p.pasaporte_numero ?? "—"} · vence {fecha(p.pasaporte_vence)}</span>
              </li>
            ))}
            {!pasajeros?.length && <li className="py-2 text-stone-400">Sin pasajeros. Agrégalos en la ficha del cliente.</li>}
          </ul>
        </Tarjeta>
        <Tarjeta titulo="Estado y notas">
          <form action={cambiarEstadoExpediente.bind(null, id)} className="space-y-3">
            <Selector etiqueta="Estado" name="estado" opciones={ETIQUETAS.estado_expediente} defaultValue={e.estado} />
            <AreaTexto etiqueta="Notas internas" name="notas" defaultValue={e.notas ?? ""} />
            <Boton variante="secundario">Guardar</Boton>
          </form>
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-stone-100 pt-4">
            <Dato etiqueta="Creado">{fecha(e.creado_en)}</Dato>
            <Dato etiqueta="Costo total con proveedores">{dinero(e.costo_proveedores)}</Dato>
          </dl>
        </Tarjeta>
      </div>
    </>
  );
}

type Pax = { id: string; nombre: string; pasaporte_numero: string | null; pasaporte_vence: string | null };
type Pago = { id: string; monto: number; fecha: string; metodo: string; referencia: string | null; detalle?: string };

function ListaPagos({ pagos, quitar }: { pagos: Pago[]; quitar?: (id: string) => () => Promise<void> }) {
  if (!pagos.length) return <p className="text-sm text-stone-400">Sin pagos registrados.</p>;
  return (
    <ul className="divide-y divide-stone-100 text-sm">
      {pagos.map((p) => (
        <li key={p.id} className="flex items-center justify-between gap-3 py-2">
          <div>
            <div className="font-medium">{dinero(p.monto)}</div>
            <div className="text-xs text-stone-500">{fecha(p.fecha)} · {ETIQUETAS.metodo_pago[p.metodo as keyof typeof ETIQUETAS.metodo_pago]}{p.referencia ? ` · ${p.referencia}` : ""}{p.detalle ? ` · ${p.detalle}` : ""}</div>
          </div>
          {quitar && <form action={quitar(p.id)}><button className="text-xs text-stone-400 hover:text-red-700">Quitar</button></form>}
        </li>
      ))}
    </ul>
  );
}

function Resumen({ titulo, valor, detalle, alerta, extra }: { titulo: string; valor: string; detalle?: string; alerta?: boolean; extra?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="text-xs text-stone-500">{titulo}</div>
      <div className={`mt-1 text-xl font-semibold ${alerta ? "text-amber-700" : ""}`}>{valor}</div>
      {detalle && <div className="mt-1 text-xs text-stone-500">{detalle}</div>}
      {extra}
    </div>
  );
}
