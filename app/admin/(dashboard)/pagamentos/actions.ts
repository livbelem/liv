"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireActiveAdmin } from "@/lib/auth/require-admin";
import { revalidateStore } from "@/lib/revalidate-store";
import { round2, rulesToRow } from "@/lib/store-settings";
import { storeSettingsSchema, type StoreSettingsInput } from "@/lib/validations/store-settings";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export async function saveStoreSettings(input: StoreSettingsInput): Promise<ActionResult> {
  if (!(await requireActiveAdmin())) {
    return { ok: false, error: "Você não tem permissão para isso." };
  }

  const parsed = storeSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }
  const data = parsed.data;

  // cliente com a sessão do admin: o RLS (is_admin) também protege a gravação
  const supabase = await createClient();
  const { data: saved, error } = await supabase
    .from("store_settings")
    .update({
      free_shipping_min: round2(data.freeShippingMin),
      shipping_cost: round2(data.shippingCost),
      pix_discount_percent: round2(data.pixDiscountPercent),
      installment_rules: rulesToRow(
        data.installmentRules.map((r) => ({ minAmount: round2(r.minAmount), installments: r.installments }))
      ),
      installments_interest_free: data.installmentsInterestFree,
      max_installments: data.maxInstallments,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1)
    .select("id");

  if (error) {
    if (/max_installments/.test(error.message)) {
      return {
        ok: false,
        error:
          "Falta preparar o banco: rode supabase/migrations/0010_max_installments.sql no SQL Editor do Supabase.",
      };
    }
    if (/store_settings/.test(error.message) && /exist|schema cache/i.test(error.message)) {
      return {
        ok: false,
        error:
          "Falta preparar o banco: rode supabase/migrations/0009_payment_settings.sql no SQL Editor do Supabase.",
      };
    }
    return { ok: false, error: error.message };
  }
  if (!saved || saved.length === 0) {
    return { ok: false, error: "Não foi possível salvar (sem permissão ou configuração ausente)." };
  }

  // vitrine (preços no Pix, parcelas, frete grátis) muda na hora
  revalidateStore();
  revalidatePath("/admin/pagamentos");
  return { ok: true };
}
