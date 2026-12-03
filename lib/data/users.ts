import { createAdminClient } from "@/lib/supabase/admin";

export interface PanelUser {
  id: string;
  name: string | null;
  email: string;
  active: boolean;
  createdAt: string;
  lastSignInAt: string | null;
}

/** Sinaliza que a migration 0007 (coluna profiles.active) ainda não rodou. */
export class UsersMigrationPendingError extends Error {}

/** Usuários com acesso ao painel (role = admin), ativos primeiro. */
export async function getPanelUsers(): Promise<PanelUser[]> {
  const admin = createAdminClient();

  const { data: profiles, error } = await admin
    .from("profiles")
    .select("id, full_name, active, created_at")
    .eq("role", "admin");
  if (error?.code === "42703") throw new UsersMigrationPendingError(error.message);
  if (error) throw new Error(error.message);

  const { data: authData, error: authError } = await admin.auth.admin.listUsers({
    perPage: 1000,
  });
  if (authError) throw new Error(authError.message);
  const authById = new Map(authData.users.map((u) => [u.id, u]));

  return (profiles ?? [])
    .map((p) => {
      const authUser = authById.get(p.id);
      return {
        id: p.id,
        name: p.full_name,
        email: authUser?.email ?? "—",
        active: p.active,
        createdAt: p.created_at,
        lastSignInAt: authUser?.last_sign_in_at ?? null,
      };
    })
    .sort(
      (a, b) =>
        Number(b.active) - Number(a.active) ||
        (a.name ?? a.email).localeCompare(b.name ?? b.email, "pt-BR")
    );
}
