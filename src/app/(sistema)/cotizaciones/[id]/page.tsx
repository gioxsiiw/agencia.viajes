import Link from "next/link";
import { notFound } from "next/navigation";
import { AreaTexto, Boton, BotonLink, Campo, Dato, Encabezado, Insignia, Selector, Tarjeta } from "@/components/ui";
import { BotonConfirmar } from "@/components/confirmar";
import { requerirSesion } from "@/lib/sesion";
import { dinero, ETIQUETAS, fecha } from "@/lib/formato";
import {
  aceptarCotizacion, actualizarCotizacion, actualizarServicio, agregarServicio,
  cambiarEstado, duplicarCotizacion, eliminarServicio,
} from "../acciones";

const celda = "w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 text-sm hover:border-stone-200 focus:border-marca-500 focus:bg-white outline-none";

export default async function EditorCotizacion({ params }: PageProps<"/cotizaciones/[id]">) {
  const { id } = await params;
  const { supabase } = await requerirSesion();
  const [{ data: c }, { data: servicios }, { data: proveedores }, { data: expediente }] = await Promise.all([
    supabase.from("v_cotizaciones").select("*").eq("id", id).maybeSingle(),
    supabase.from("cotizacion_servicios").select("*").eq("cotizacion_id", id).order("orden").order("creado_en"),
    supabase.from("proveedores").select("id, nombre").order("nombre"),
    supabase.from("expedientes").select("id, folio").eq("cotizacion_id", id).maybeSingle(),
  ]);
  if (!c) notFound();
  const editable = c.estado === "borrador" || c.estado === "enviada";
  const opcionesProv: [string, string][] = (proveedores ?? []).map((p) => [p.id, p.nombre]);

  return (
    <>
      <Encabezado
        titulo={<>{c.folio} <span className="text-base font-normal text-stone-500">· {c.destino}{c.version > 1 ? ` · versión ${c.version}` : ""}</span></>}
        subtitulo={<>Para <Link href={`/clientes/${c.cliente_id}`} className="text-marca-700 hover:underline">{c.cliente_nombre}</Link> · <Insignia estado={c.estado}>{ETIQUETAS.estado_cotizacion[c.estado as keyof typeof ETIQUETAS.estado_cotizacion]}</Insignia></>}
        acciones={
          <>
            <BotonLink variante="secundario" href={`/cotizaciones/${id}/imprimir`}>Vista para el cliente</BotonLink>
            <form action={duplicarCotizacion.bind(null, id)}><Boton variante="secundario">Duplicar como nueva versión</Boton></form>
            {c.estado === "borrador" && <form action={cambiarEstado.bind(null, id, "enviada")}><Boton variante="secundario">Marcar enviada</Boton></form>}
            {editable && <form action={cambiarEstado.bind(null, id, "rechazada")}><Boton variante="peligro">Rechazada</Boton></form>}
            {c.estado === "rechazada" && <form action={cambiarEstado.bind(null, id, "borrador")}><Boton variante="secundario">Reabrir</Boton></form>}
            {editable && (
              <form action={aceptarCotizacion.bind(null, id)}>
                <BotonConfirmar mensaje="¿El cliente aceptó? Se creará el expediente con una reserva por cada servicio." className="inline-flex items-center rounded-lg bg-marca-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-marca-700">
                  ✓ Cliente aceptó
                </BotonConfirmar>
              </form>
            )}
            {expediente && <BotonLink href={`/expedientes/${expediente.id}`}>Ver expediente {expediente.folio}</BotonLink>}
          </>
        }
      />

      <div className="mb-4 grid grid-cols-3 gap-3">
        <Resumen titulo="Precio al cliente" valor={dinero(c.precio_total)} />
        <Resumen titulo="Costo con proveedores" valor={dinero(c.costo_total)} />
        <Resumen titulo="Margen" valor={<>{dinero(c.margen)}{c.margen_pct != null && <span className="text-sm font-normal text-stone-500"> · {c.margen_pct}%</span>}</>} destacado />
      </div>

      <Tarjeta titulo="Servicios" className="mb-4">
        <div className="-mx-5 -mt-5 overflow-x-auto">
          <table className="w-full min-w-[1040px] text-sm">
            <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-3 py-2 font-medium">Tipo</th>
                <th className="px-3 py-2 font-medium">Descripción</th>
                <th className="px-3 py-2 font-medium">Proveedor</th>
                <th className="px-3 py-2 font-medium">Fecha</th>
                <th className="px-3 py-2 font-medium w-20">Cant.</th>
                <th className="px-3 py-2 font-medium w-28">Costo unit.</th>
                <th className="px-3 py-2 font-medium w-28">Precio unit.</th>
                <th className="px-3 py-2 font-medium text-right">Subtotal</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {(servicios ?? []).map((s) => {
                const fid = `s-${s.id}`;
                return (
                  <tr key={s.id}>
                    <td className="px-2 py-1.5 min-w-[7.5rem]"><select form={fid} name="tipo" defaultValue={s.tipo} disabled={!editable} className={celda}>{Object.entries(ETIQUETAS.tipo_servicio).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></td>
                    <td className="px-2 py-1.5 min-w-[14rem]"><input form={fid} name="descripcion" defaultValue={s.descripcion} required disabled={!editable} className={celda} /></td>
                    <td className="px-2 py-1.5 min-w-[9rem]"><select form={fid} name="proveedor_id" defaultValue={s.proveedor_id ?? ""} disabled={!editable} className={celda}><option value="">—</option>{opcionesProv.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></td>
                    <td className="px-2 py-1.5"><input form={fid} name="fecha" type="date" defaultValue={s.fecha ?? ""} disabled={!editable} className={celda} /></td>
                    <td className="px-2 py-1.5"><input form={fid} name="cantidad" type="number" step="any" min="0.01" defaultValue={s.cantidad} disabled={!editable} className={celda} /></td>
                    <td className="px-2 py-1.5"><input form={fid} name="costo_unitario" type="number" step="0.01" min="0" defaultValue={s.costo_unitario} disabled={!editable} className={celda} /></td>
                    <td className="px-2 py-1.5"><input form={fid} name="precio_unitario" type="number" step="0.01" min="0" defaultValue={s.precio_unitario} disabled={!editable} className={celda} /></td>
                    <td className="px-3 py-1.5 text-right font-medium">{dinero(Number(s.cantidad) * Number(s.precio_unitario))}</td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-right">
                      {editable && (
                        <>
                          <form id={fid} action={actualizarServicio.bind(null, id, s.id)} className="inline"><button className="text-xs text-marca-700 hover:underline">Guardar</button></form>
                          <form action={eliminarServicio.bind(null, id, s.id)} className="ml-2 inline"><button className="text-xs text-stone-400 hover:text-red-700">Quitar</button></form>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!servicios?.length && <tr><td colSpan={9} className="px-4 py-8 text-center text-stone-400">Agrega el primer servicio abajo.</td></tr>}
            </tbody>
          </table>
        </div>
        {editable && (
          <form action={agregarServicio.bind(null, id)} className="mt-5 grid items-end gap-2 border-t border-stone-100 pt-5 sm:grid-cols-4 lg:grid-cols-8">
            <Selector etiqueta="Tipo" name="tipo" opciones={ETIQUETAS.tipo_servicio} defaultValue="hotel" />
            <Campo etiqueta="Descripción" name="descripcion" required placeholder="Hotel Riu 5 noches, todo incluido" className="sm:col-span-3 lg:col-span-2" />
            <Selector etiqueta="Proveedor" name="proveedor_id" vacio="—" opciones={opcionesProv} />
            <Campo etiqueta="Fecha" name="fecha" type="date" defaultValue={c.fecha_inicio ?? ""} />
            <Campo etiqueta="Cantidad" name="cantidad" type="number" step="any" min="0.01" defaultValue={1} />
            <Campo etiqueta="Costo unit." name="costo_unitario" type="number" step="0.01" min="0" required />
            <Campo etiqueta="Precio unit." name="precio_unitario" type="number" step="0.01" min="0" required />
            <Boton variante="secundario" className="sm:col-span-4 lg:col-span-8 sm:justify-self-start">+ Agregar servicio</Boton>
          </form>
        )}
        {!opcionesProv.length && editable && <p className="mt-2 text-xs text-stone-500">Tip: da de alta tus proveedores en <Link href="/proveedores" className="text-marca-700 underline">Proveedores</Link> para elegirlos aquí.</p>}
      </Tarjeta>

      <Tarjeta titulo="Datos del viaje">
        {editable ? (
          <form action={actualizarCotizacion.bind(null, id)} className="grid gap-4 sm:grid-cols-3">
            <Campo etiqueta="Destino" name="destino" required defaultValue={c.destino} />
            <Campo etiqueta="Salida" name="fecha_inicio" type="date" defaultValue={c.fecha_inicio ?? ""} />
            <Campo etiqueta="Regreso" name="fecha_fin" type="date" defaultValue={c.fecha_fin ?? ""} />
            <Campo etiqueta="Adultos" name="adultos" type="number" min={0} defaultValue={c.adultos} />
            <Campo etiqueta="Menores" name="menores" type="number" min={0} defaultValue={c.menores} />
            <Campo etiqueta="Vigencia" name="vigencia" type="date" defaultValue={c.vigencia ?? ""} />
            <AreaTexto etiqueta="Notas para el cliente" name="notas" defaultValue={c.notas ?? ""} className="sm:col-span-3" />
            <div><Boton variante="secundario">Guardar datos</Boton></div>
          </form>
        ) : (
          <dl className="grid gap-4 sm:grid-cols-3">
            <Dato etiqueta="Destino">{c.destino}</Dato>
            <Dato etiqueta="Fechas">{fecha(c.fecha_inicio)} – {fecha(c.fecha_fin)}</Dato>
            <Dato etiqueta="Pasajeros">{c.adultos} adultos, {c.menores} menores</Dato>
            <Dato etiqueta="Notas">{c.notas}</Dato>
          </dl>
        )}
      </Tarjeta>
    </>
  );
}

function Resumen({ titulo, valor, destacado }: { titulo: string; valor: React.ReactNode; destacado?: boolean }) {
  return (
    <div className={`rounded-xl border p-4 shadow-sm ${destacado ? "border-marca-200 bg-marca-50" : "border-stone-200 bg-white"}`}>
      <div className="text-xs text-stone-500">{titulo}</div>
      <div className="mt-1 text-xl font-semibold">{valor}</div>
    </div>
  );
}
