import { Alerta, Boton, Campo, Encabezado, Tabla, Tarjeta, Td } from "@/components/ui";
import { requerirSesion } from "@/lib/sesion";
import { ETIQUETAS } from "@/lib/formato";
import { cambiarContrasena, guardarAgencia, guardarPerfil } from "./acciones";

export default async function Cuenta({ searchParams }: PageProps<"/cuenta">) {
  const { ok, error } = await searchParams;
  const { supabase, perfil } = await requerirSesion();
  const [{ data: agencia }, { data: usuarios }] = await Promise.all([
    supabase.from("agencias").select("*").eq("id", perfil.agencia_id).single(),
    supabase.from("perfiles").select("id, nombre, rol, activo").order("nombre"),
  ]);
  const esDuena = perfil.rol === "duena";
  return (
    <>
      <Encabezado titulo="Mi cuenta y agencia" />
      {ok && <div className="mb-4"><Alerta tipo="ok">Contraseña actualizada.</Alerta></div>}
      {error && <div className="mb-4"><Alerta>{String(error)}</Alerta></div>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Tarjeta titulo="Mis datos">
          <form action={guardarPerfil} className="space-y-3">
            <Campo etiqueta="Nombre" name="nombre" defaultValue={perfil.nombre} required />
            <Boton variante="secundario">Guardar</Boton>
          </form>
          <form action={cambiarContrasena} className="mt-6 space-y-3 border-t border-stone-100 pt-4">
            <Campo etiqueta="Nueva contraseña" name="contrasena" type="password" minLength={8} required />
            <Boton variante="secundario">Cambiar contraseña</Boton>
          </form>
        </Tarjeta>
        <Tarjeta titulo="Datos de la agencia">
          {esDuena ? (
            <form action={guardarAgencia} className="space-y-3">
              <Campo etiqueta="Nombre" name="nombre" defaultValue={agencia?.nombre} required />
              <Campo etiqueta="Teléfono" name="telefono" defaultValue={agencia?.telefono ?? ""} />
              <Campo etiqueta="Correo" name="correo" type="email" defaultValue={agencia?.correo ?? ""} />
              <Boton variante="secundario">Guardar</Boton>
              <p className="text-xs text-stone-500">Aparecen en la cotización que ve el cliente.</p>
            </form>
          ) : (
            <p className="text-sm">{agencia?.nombre}</p>
          )}
        </Tarjeta>
        <div className="lg:col-span-2">
          <Tabla columnas={["Usuario", "Rol", "Activo"]}>
            {(usuarios ?? []).map((u) => (
              <tr key={u.id}><Td>{u.nombre}</Td><Td>{ETIQUETAS.rol[u.rol as keyof typeof ETIQUETAS.rol]}</Td><Td>{u.activo ? "Sí" : "No"}</Td></tr>
            ))}
          </Tabla>
        </div>
      </div>
    </>
  );
}
