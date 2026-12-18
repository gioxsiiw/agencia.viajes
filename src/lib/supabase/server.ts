import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { crearClienteDemo, modoDemo } from "@/lib/demo/cliente";

type AlmacenCookies = Awaited<ReturnType<typeof cookies>>;

function crearClienteReal(cookieStore: AlmacenCookies) {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Llamado desde un Server Component: el proxy ya refresca la sesión.
          }
        },
      },
    },
  );
}

export async function crearClienteServidor() {
  if (modoDemo()) return crearClienteDemo() as unknown as ReturnType<typeof crearClienteReal>;
  return crearClienteReal(await cookies());
}
