import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const siguiente = searchParams.get("siguiente") ?? "/";
  const destino = siguiente.startsWith("/") && !siguiente.startsWith("//") ? siguiente : "/";
  const supabase = await crearClienteServidor();

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const tipo = searchParams.get("type") as EmailOtpType | null;

  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && tipo
      ? await supabase.auth.verifyOtp({ type: tipo, token_hash: tokenHash })
      : { error: new Error("enlace inválido") };

  if (error) return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent("El enlace ya no es válido")}`);
  return NextResponse.redirect(`${origin}${destino}`);
}
