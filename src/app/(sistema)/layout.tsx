import Link from "next/link";
import { Navegacion } from "@/components/navegacion";
import { requerirSesion } from "@/lib/sesion";
import { ETIQUETAS } from "@/lib/formato";
import { cerrarSesion } from "../(acceso)/acciones";
import { modoDemo } from "@/lib/demo/cliente";

export default async function LayoutSistema({ children }: { children: React.ReactNode }) {
  const { perfil } = await requerirSesion();
  return (
    <div className="min-h-screen md:flex">
      <aside className="no-imprimir flex flex-col bg-marca-900 py-4 md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0">
        <Link href="/" className="mb-4 block px-5">
          <div className="text-xs uppercase tracking-widest text-marca-200">Agencia</div>
          <div className="truncate text-lg font-semibold text-white">{perfil.agencias?.nombre ?? "Mi agencia"}</div>
        </Link>
        <Navegacion />
        <div className="mt-auto hidden border-t border-white/10 px-5 pt-4 md:block">
          <Link href="/cuenta" className="block text-sm text-white hover:underline">{perfil.nombre}</Link>
          <div className="text-xs text-marca-200">{ETIQUETAS.rol[perfil.rol]}</div>
          <form action={cerrarSesion}>
            <button className="mt-2 text-xs text-marca-200 hover:text-white">Cerrar sesión</button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        {modoDemo() && (
          <div className="no-imprimir mx-auto mb-4 max-w-6xl rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">
            <b>Modo demostración:</b> datos de ejemplo guardados en memoria. Puedes crear y editar todo; se reinicia al apagar el servidor.
          </div>
        )}
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
