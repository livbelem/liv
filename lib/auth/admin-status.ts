import type { SupabaseClient } from "@supabase/supabase-js";

export interface AdminStatus {
  isAdmin: boolean;
  active: boolean;
}

/**
 * Lê papel e status do usuário. Se a migration 0007 (coluna profiles.active)
 * ainda não rodou, trata todo admin como ativo em vez de trancar o painel.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function getAdminStatus(supabase: SupabaseClient<any, any, any>, userId: string): Promise<AdminStatus> {
  const withActive = await supabase
    .from("profiles")
    .select("role, active")
    .eq("id", userId)
    .maybeSingle();

  if (!withActive.error) {
    const row = withActive.data as { role?: string; active?: boolean } | null;
    return { isAdmin: row?.role === "admin", active: row?.active !== false };
  }

  const roleOnly = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  const row = roleOnly.data as { role?: string } | null;
  return { isAdmin: row?.role === "admin", active: true };
}
