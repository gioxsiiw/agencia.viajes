import { AreaTexto, Boton, BotonLink, Campo, Encabezado, Selector, Tarjeta } from "@/components/ui";
import { requerirSesion } from "@/lib/sesion";
import { hoyISO } from "@/lib/formato";
import { crearCotizacion } from "../acciones";

export default async function NuevaCotizacion({ searchParams }: PageProps<"/cotizaciones/nueva">) {
  const { cliente } = await searchParams;
  const { supabase } = await requerirSesion();
  const { data: clientes } = await supabase.from("clientes").select("id, nombre").order("nombre");

  if (!clientes?.length) {
    return (
      <>
        <Encabezado titulo="Nueva cotización" />
        <Tarjeta className="max-w-xl">
          <p className="mb-4 text-sm text-stone-600">Primero registra al cliente al que le vas a cotizar.</p>
          <BotonLink href="/clientes/nuevo">+ Nuevo cliente</BotonLink>
        </Tarjeta>
      </>
    );
  }

  return (
    <>
      <Encabezado titulo="Nueva cotización" subtitulo="Después de guardar agregas los servicios (vuelo, hotel, traslados…)" />
      <Tarjeta className="max-w-2xl">
        <form action={crearCotizacion} className="grid gap-4 sm:grid-cols-2">
          <Selector etiqueta="Cliente" name="cliente_id" required defaultValue={typeof cliente === "string" ? cliente : ""} vacio="Elige un cliente…" opciones={clientes.map((c): [string, string] => [c.id, c.nombre])} className="sm:col-span-2" />
          <Campo etiqueta="Destino" name="destino" required placeholder="Ej. Cancún, Europa, Disney Orlando" className="sm:col-span-2" />
          <Campo etiqueta="Salida" name="fecha_inicio" type="date" />
          <Campo etiqueta="Regreso" name="fecha_fin" type="date" />
          <Campo etiqueta="Adultos" name="adultos" type="number" min={0} defaultValue={2} />
          <Campo etiqueta="Menores" name="menores" type="number" min={0} defaultValue={0} />
          <Campo etiqueta="Vigencia de la cotización" name="vigencia" type="date" defaultValue={hoyISO(7)} />
          <AreaTexto etiqueta="Notas para el cliente (incluye, no incluye, condiciones)" name="notas" className="sm:col-span-2" />
          <div className="sm:col-span-2"><Boton>Crear y agregar servicios</Boton></div>
        </form>
      </Tarjeta>
    </>
  );
}
