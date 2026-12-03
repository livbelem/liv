import { createClient } from "@/lib/supabase/server";
import { getAdminStatus } from "./admin-status";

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

  const status = await getAdminStatus(supabase, user.id);
  return status.isAdmin && status.active ? user.id : null;
}
