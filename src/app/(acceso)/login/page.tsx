import Link from "next/link";
import { Alerta, Boton, Campo } from "@/components/ui";
import { iniciarSesion } from "../acciones";

export default async function Login({ searchParams }: PageProps<"/login">) {
  const { error, aviso } = await searchParams;
  return (
    <form action={iniciarSesion} className="space-y-4">
      <h2 className="text-lg font-semibold">Iniciar sesión</h2>
      {error && <Alerta>{String(error)}</Alerta>}
      {aviso && <Alerta tipo="ok">{String(aviso)}</Alerta>}
      <Campo etiqueta="Correo" name="correo" type="email" required autoComplete="email" />
      <Campo etiqueta="Contraseña" name="contrasena" type="password" required autoComplete="current-password" />
      <Boton className="w-full">Entrar</Boton>
      <div className="flex justify-between text-sm">
        <Link href="/recuperar" className="text-marca-600 hover:underline">¿Olvidaste tu contraseña?</Link>
        <Link href="/registro" className="text-marca-600 hover:underline">Crear cuenta</Link>
      </div>
    </form>
  );
}
