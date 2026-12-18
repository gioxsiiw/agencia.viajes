import Link from "next/link";
import { notFound } from "next/navigation";
import { Boton, BotonLink, Campo, Encabezado, Insignia, Tabla, Tarjeta, Td } from "@/components/ui";
import { requerirSesion } from "@/lib/sesion";
import { dinero, ETIQUETAS, fecha, hoyISO } from "@/lib/formato";
import { actualizarCliente, agregarPasajero, eliminarPasajero } from "../acciones";
import { FormularioCliente } from "../formulario";

export default async function FichaCliente({ params }: PageProps<"/clientes/[id]">) {
  const { id } = await params;
  const { supabase } = await requerirSesion();
  const [{ data: cliente }, { data: pasajeros }, { data: cotizaciones }, { data: expedientes }] = await Promise.all([
    supabase.from("clientes").select("*").eq("id", id).maybeSingle(),
    supabase.from("pasajeros").select("*").eq("cliente_id", id).order("creado_en"),
    supabase.from("v_cotizaciones").select("id, folio, destino, estado, precio_total, version, creado_en").eq("cliente_id", id).order("creado_en", { ascending: false }),
    supabase.from("v_expedientes").select("id, folio, destino, estado, total, saldo, fecha_inicio").eq("cliente_id", id).order("fecha_inicio", { ascending: false }),
  ]);
  if (!cliente) notFound();
  const en6meses = hoyISO(180);

  return (
    <>
      <Encabezado
        titulo={cliente.nombre}
        subtitulo={[cliente.telefono, cliente.correo, cliente.canal_origen && `Llegó por ${cliente.canal_origen}`].filter(Boolean).join(" · ")}
        acciones={<BotonLink href={`/cotizaciones/nueva?cliente=${id}`}>+ Nueva cotización</BotonLink>}
      />
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <Tarjeta titulo="Pasajeros">
            <Tabla columnas={["Nombre", "Nacimiento", "Pasaporte", "Vence", ""]} vacio="Sin pasajeros.">
              {(pasajeros ?? []).map((p) => (
                <tr key={p.id}>
                  <Td className="font-medium">{p.nombre}</Td>
                  <Td>{fecha(p.fecha_nacimiento)}</Td>
                  <Td>{p.pasaporte_numero ?? "—"}</Td>
                  <Td className={p.pasaporte_vence && p.pasaporte_vence < en6meses ? "font-medium text-red-700" : ""}>{fecha(p.pasaporte_vence)}</Td>
                  <Td>
                    <form action={eliminarPasajero.bind(null, id, p.id)}>
                      <button className="text-xs text-stone-400 hover:text-red-700">Quitar</button>
                    </form>
                  </Td>
                </tr>
              ))}
            </Tabla>
            <form action={agregarPasajero.bind(null, id)} className="mt-4 grid items-end gap-2 sm:grid-cols-5">
              <Campo etiqueta="Nombre" name="nombre" required className="sm:col-span-2" />
              <Campo etiqueta="Nacimiento" name="fecha_nacimiento" type="date" />
              <Campo etiqueta="Pasaporte" name="pasaporte_numero" />
              <Campo etiqueta="Vence" name="pasaporte_vence" type="date" />
              <Boton variante="secundario" className="sm:col-span-5 sm:justify-self-start">+ Agregar pasajero</Boton>
            </form>
            <p className="mt-2 text-xs text-stone-500">Los pasaportes que vencen en menos de 6 meses aparecen en rojo.</p>
          </Tarjeta>

          <Tarjeta titulo="Viajes (expedientes)">
            <Tabla columnas={["Folio", "Destino", "Salida", "Estado", "Total", "Saldo"]} vacio="Todavía no ha viajado con la agencia.">
              {(expedientes ?? []).map((e) => (
                <tr key={e.id}>
                  <Td><Link href={`/expedientes/${e.id}`} className="font-medium text-marca-700 hover:underline">{e.folio}</Link></Td>
                  <Td>{e.destino}</Td>
                  <Td>{fecha(e.fecha_inicio)}</Td>
                  <Td><Insignia estado={e.estado}>{ETIQUETAS.estado_expediente[e.estado as keyof typeof ETIQUETAS.estado_expediente]}</Insignia></Td>
                  <Td>{dinero(e.total)}</Td>
                  <Td className={Number(e.saldo) > 0 ? "text-amber-700" : ""}>{dinero(e.saldo)}</Td>
                </tr>
              ))}
            </Tabla>
          </Tarjeta>

          <Tarjeta titulo="Cotizaciones">
            <Tabla columnas={["Folio", "Destino", "Estado", "Precio", "Fecha"]} vacio="Sin cotizaciones.">
              {(cotizaciones ?? []).map((c) => (
                <tr key={c.id}>
                  <Td><Link href={`/cotizaciones/${c.id}`} className="font-medium text-marca-700 hover:underline">{c.folio}</Link>{c.version > 1 && <span className="text-xs text-stone-500"> v{c.version}</span>}</Td>
                  <Td>{c.destino}</Td>
                  <Td><Insignia estado={c.estado}>{ETIQUETAS.estado_cotizacion[c.estado as keyof typeof ETIQUETAS.estado_cotizacion]}</Insignia></Td>
                  <Td>{dinero(c.precio_total)}</Td>
                  <Td className="text-stone-500">{fecha(c.creado_en)}</Td>
                </tr>
              ))}
            </Tabla>
          </Tarjeta>
        </div>

        <Tarjeta titulo="Datos del cliente" className="lg:col-span-2 self-start">
          <FormularioCliente accion={actualizarCliente.bind(null, id)} cliente={cliente} textoBoton="Guardar cambios" />
        </Tarjeta>
      </div>
    </>
  );
}
