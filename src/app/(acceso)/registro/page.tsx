import Link from "next/link";
import { Alerta, Boton, Campo } from "@/components/ui";
import { registrarse } from "../acciones";

export default async function Registro({ searchParams }: PageProps<"/registro">) {
  const { error } = await searchParams;
  return (
    <form action={registrarse} className="space-y-4">
      <h2 className="text-lg font-semibold">Crear cuenta de la agencia</h2>
      <p className="text-sm text-stone-500">Quien crea la cuenta queda como dueña de la agencia.</p>
      {error && <Alerta>{String(error)}</Alerta>}
      <Campo etiqueta="Nombre de la agencia" name="agencia" required />
      <Campo etiqueta="Tu nombre" name="nombre" required />
      <Campo etiqueta="Correo" name="correo" type="email" required />
      <Campo etiqueta="Contraseña (mínimo 8)" name="contrasena" type="password" minLength={8} required />
      <Boton className="w-full">Crear cuenta</Boton>
      <p className="text-center text-sm">
        <Link href="/login" className="text-marca-600 hover:underline">Ya tengo cuenta</Link>
      </p>
    </form>
  );
}
