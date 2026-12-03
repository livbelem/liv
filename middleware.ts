import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

// Só o painel usa sessão. A loja não tem login de cliente, então não paga
// a consulta de autenticação ao Supabase a cada página visitada.
export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
