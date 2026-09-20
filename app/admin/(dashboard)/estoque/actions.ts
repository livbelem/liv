"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { stockEntrySchema, type StockEntryInput } from "@/lib/validations/stock";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export async function registerStockEntry(input: StockEntryInput): Promise<ActionResult> {
  const parsed = stockEntrySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const { variantId, type, quantity, note } = parsed.data;
  const signedQuantity =
    type === "saida" ? -Math.abs(quantity) : type === "entrada" ? Math.abs(quantity) : quantity;

  const supabase = await createClient();
  const { error } = await supabase.rpc("fn_register_stock_movement", {
    p_variant_id: variantId,
    p_type: type,
    p_quantity: signedQuantity,
    p_note: note || null,
    p_reference_type: "manual",
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/estoque");
  revalidatePath("/admin");
  return { ok: true };
}
