import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

/**
 * Cliente só de leitura pública (anon key, sem sessão/cookies) para a vitrine.
 * Como não lê cookies, as páginas da loja podem ser cacheadas (ISR) em vez de
 * consultar o banco a cada visita. O RLS continua valendo: só enxerga o que é
 * público (produtos ativos, categorias, banners ativos).
 */
export function createPublicClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}
