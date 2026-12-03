"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireActiveAdmin } from "@/lib/auth/require-admin";
import {
  createUserSchema,
  updateUserSchema,
  type CreateUserInput,
  type UpdateUserInput,
} from "@/lib/validations/user";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

const FORBIDDEN: ActionResult = { ok: false, error: "Você não tem permissão para isso." };

// "100 anos": na prática, bloqueio até ser reativado
const BAN_FOREVER = "876000h";

function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("already") && (m.includes("registered") || m.includes("exists"))) {
    return "Já existe um usuário com este e-mail.";
  }
  if (m.includes("password")) return "Senha fraca: use pelo menos 8 caracteres.";
  if (m.includes("email")) return "E-mail inválido.";
  return message;
}

export async function createUser(input: CreateUserInput): Promise<ActionResult> {
  if (!(await requireActiveAdmin())) return FORBIDDEN;

  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }
  const { name, email, password } = parsed.data;

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  });
  if (error || !data.user) {
    return { ok: false, error: translateAuthError(error?.message ?? "Não foi possível criar.") };
  }

  // o trigger handle_new_user já criou o profile como "customer"
  const { error: profileError } = await admin
    .from("profiles")
    .upsert({ id: data.user.id, full_name: name, role: "admin", active: true });

  if (profileError) {
    // não deixa um login órfão sem acesso para trás
    await admin.auth.admin.deleteUser(data.user.id);
    return { ok: false, error: profileError.message };
  }

  revalidatePath("/admin/usuarios");
  return { ok: true };
}

export async function updateUser(id: string, input: UpdateUserInput): Promise<ActionResult> {
  if (!(await requireActiveAdmin())) return FORBIDDEN;

  const parsed = updateUserSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }
  const { name, email, password } = parsed.data;

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(id, {
    email,
    email_confirm: true,
    user_metadata: { full_name: name },
    ...(password ? { password } : {}),
  });
  if (error) return { ok: false, error: translateAuthError(error.message) };

  const { error: profileError } = await admin
    .from("profiles")
    .update({ full_name: name })
    .eq("id", id);
  if (profileError) return { ok: false, error: profileError.message };

  revalidatePath("/admin/usuarios");
  return { ok: true };
}

export async function setUserActive(id: string, active: boolean): Promise<ActionResult> {
  const currentUserId = await requireActiveAdmin();
  if (!currentUserId) return FORBIDDEN;

  if (!active && id === currentUserId) {
    return { ok: false, error: "Você não pode desativar o seu próprio usuário." };
  }

  const admin = createAdminClient();

  if (!active) {
    const { count } = await admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
      .eq("active", true)
      .neq("id", id);
    if (!count) {
      return { ok: false, error: "É preciso manter pelo menos um usuário ativo." };
    }
  }

  // bloqueia (ou libera) o login no Supabase Auth: sem isso a sessão seguiria válida
  const { error: authError } = await admin.auth.admin.updateUserById(id, {
    ban_duration: active ? "none" : BAN_FOREVER,
  });
  if (authError) return { ok: false, error: authError.message };

  const { error } = await admin
    .from("profiles")
    .update({ active })
    .eq("id", id)
    .eq("role", "admin");
  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/usuarios");
  return { ok: true };
}
