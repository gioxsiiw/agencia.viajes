import { Boton, Campo, Encabezado, Selector, Tabla, Tarjeta, Td } from "@/components/ui";
import { requerirSesion } from "@/lib/sesion";
import { ETIQUETAS } from "@/lib/formato";
import { crearProveedor, eliminarProveedor } from "./acciones";

export default async function Proveedores() {
  const { supabase } = await requerirSesion();
  const { data } = await supabase.from("proveedores").select("*").order("nombre");
  return (
    <>
      <Encabezado titulo="Proveedores" subtitulo="Catálogo básico: aerolíneas, hoteles, operadores, transporte y seguros" />
      <Tarjeta className="mb-4">
        <form action={crearProveedor} className="grid items-end gap-2 sm:grid-cols-6">
          <Campo etiqueta="Nombre" name="nombre" required className="sm:col-span-2" />
          <Selector etiqueta="Tipo" name="tipo" opciones={ETIQUETAS.tipo_proveedor} />
          <Campo etiqueta="Contacto" name="contacto" />
          <Campo etiqueta="Teléfono" name="telefono" />
          <Campo etiqueta="Correo" name="correo" type="email" />
          <Boton className="sm:justify-self-start">+ Agregar</Boton>
        </form>
      </Tarjeta>
      <Tabla columnas={["Nombre", "Tipo", "Contacto", "Teléfono", "Correo", ""]} vacio="Aún no hay proveedores.">
        {(data ?? []).map((p) => (
          <tr key={p.id}>
            <Td className="font-medium">{p.nombre}</Td>
            <Td>{ETIQUETAS.tipo_proveedor[p.tipo as keyof typeof ETIQUETAS.tipo_proveedor]}</Td>
            <Td>{p.contacto ?? "—"}</Td><Td>{p.telefono ?? "—"}</Td><Td>{p.correo ?? "—"}</Td>
            <Td><form action={eliminarProveedor.bind(null, p.id)}><button className="text-xs text-stone-400 hover:text-red-700">Quitar</button></form></Td>
          </tr>
        ))}
      </Tabla>
    </>
  );
}
