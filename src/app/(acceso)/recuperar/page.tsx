import Link from "next/link";
import { Alerta, Boton, Campo } from "@/components/ui";
import { recuperarContrasena } from "../acciones";

export default async function Recuperar({ searchParams }: PageProps<"/recuperar">) {
  const { enviado } = await searchParams;
  return (
    <form action={recuperarContrasena} className="space-y-4">
      <h2 className="text-lg font-semibold">Recuperar contraseña</h2>
      {enviado ? (
        <Alerta tipo="ok">Si el correo existe, te llegará un enlace para crear una nueva contraseña.</Alerta>
      ) : (
        <>
          <Campo etiqueta="Correo" name="correo" type="email" required />
          <Boton className="w-full">Enviar enlace</Boton>
        </>
      )}
      <p className="text-center text-sm">
        <Link href="/login" className="text-marca-600 hover:underline">Volver</Link>
      </p>
    </form>
  );
}
