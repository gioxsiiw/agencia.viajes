import Link from "next/link";
import { BotonLink, Encabezado, Tabla, Td } from "@/components/ui";
import { requerirSesion } from "@/lib/sesion";
import { fecha } from "@/lib/formato";

export default async function Clientes({ searchParams }: PageProps<"/clientes">) {
  const { q } = await searchParams;
  const busqueda = typeof q === "string" ? q.trim() : "";
  const { supabase } = await requerirSesion();
  let consulta = supabase.from("clientes").select("id, nombre, telefono, correo, canal_origen, creado_en").order("nombre").limit(200);
  if (busqueda) {
    const t = busqueda.replace(/[%,()]/g, " ");
    consulta = consulta.or(`nombre.ilike.%${t}%,telefono.ilike.%${t}%,correo.ilike.%${t}%`);
  }
  const { data: clientes } = await consulta;

  return (
    <>
      <Encabezado titulo="Clientes" subtitulo="Quienes compran viajes y sus pasajeros" acciones={<BotonLink href="/clientes/nuevo">+ Nuevo cliente</BotonLink>} />
      <form className="mb-4">
        <input name="q" defaultValue={busqueda} placeholder="Buscar por nombre, teléfono o correo…" className="w-full max-w-md rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-marca-500" />
      </form>
      <Tabla columnas={["Nombre", "Teléfono", "Correo", "Origen", "Alta"]} vacio={busqueda ? "Sin resultados." : "Aún no hay clientes. Registra el primero."}>
        {(clientes ?? []).map((c) => (
          <tr key={c.id} className="hover:bg-stone-50">
            <Td><Link href={`/clientes/${c.id}`} className="font-medium text-marca-700 hover:underline">{c.nombre}</Link></Td>
            <Td>{c.telefono ?? "—"}</Td>
            <Td>{c.correo ?? "—"}</Td>
            <Td>{c.canal_origen ?? "—"}</Td>
            <Td className="text-stone-500">{fecha(c.creado_en)}</Td>
          </tr>
        ))}
      </Tabla>
    </>
  );
}
