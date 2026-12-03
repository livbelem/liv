"use server";

import { createClient } from "@/lib/supabase/server";
import { getAdminStatus } from "@/lib/auth/admin-status";

export interface LoginResult {
  ok: boolean;
  error?: string;
}

export async function signIn(email: string, password: string): Promise<LoginResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error?.code === "user_banned") {
    return { ok: false, error: "Este usuário está desativado. Fale com um administrador." };
  }

  if (error || !data.user) {
    return { ok: false, error: "E-mail ou senha inválidos." };
  }

  const status = await getAdminStatus(supabase, data.user.id);

  if (!status.isAdmin) {
    await supabase.auth.signOut();
    return { ok: false, error: "Esta conta não tem acesso ao painel administrativo." };
  }

  if (!status.active) {
    await supabase.auth.signOut();
    return { ok: false, error: "Este usuário está desativado. Fale com um administrador." };
  }

  return { ok: true };
}
