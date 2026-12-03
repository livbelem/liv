import { createClient } from "@/lib/supabase/server";

/**
 * Garante que quem chama a ação é um admin ativo. Retorna o id do usuário
 * logado, ou null se não tiver permissão. Use antes de qualquer operação que
 * passe pela service role (que ignora RLS).
 */
export async function requireActiveAdmin(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, active")
    .eq("id", user.id)
    .single();

  return profile?.role === "admin" && profile.active ? user.id : null;
}
