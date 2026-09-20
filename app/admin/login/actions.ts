"use server";

import { createClient } from "@/lib/supabase/server";

export interface LoginResult {
  ok: boolean;
  error?: string;
}

export async function signIn(email: string, password: string): Promise<LoginResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return { ok: false, error: "E-mail ou senha inválidos." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();

  if (profile?.role !== "admin") {
    await supabase.auth.signOut();
    return { ok: false, error: "Esta conta não tem acesso ao painel administrativo." };
  }

  return { ok: true };
}
