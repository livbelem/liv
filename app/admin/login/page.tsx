import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { getAdminStatus } from "@/lib/auth/admin-status";
import { LoginForm } from "./login-form";

const ERRORS: Record<string, string> = {
  desativado: "Seu usuário foi desativado. Fale com um administrador.",
  "sem-acesso": "Esta conta não tem acesso ao painel administrativo.",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; erro?: string }>;
}) {
  const { next, erro } = await searchParams;
  const safeNext =
    next && next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";

  // já logado como admin ativo: vai direto para o painel
  if (isSupabaseConfigured() && !erro) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const status = await getAdminStatus(supabase, user.id);
      if (status.isAdmin && status.active) redirect(safeNext);
    }
  }

  return <LoginForm next={safeNext} initialError={erro ? ERRORS[erro] ?? null : null} />;
}
