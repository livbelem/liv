"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { stockEntrySchema, type StockEntryInput } from "@/lib/validations/stock";
import { revalidateStore } from "@/lib/revalidate-store";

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
  // estoque mudou: renova a vitrine em cache (disponibilidade / "Esgotado")
  revalidateStore();
  return { ok: true };
}

export async function setVariantStock(
  variantId: string,
  newQuantity: number
): Promise<ActionResult> {
  if (!Number.isInteger(newQuantity) || newQuantity < 0) {
    return { ok: false, error: "Quantidade inválida." };
  }

  const supabase = await createClient();

  const { data: variant, error: fetchError } = await supabase
    .from("product_variants")
    .select("stock_quantity")
    .eq("id", variantId)
    .single();

  if (fetchError || !variant) {
    return { ok: false, error: "Variação não encontrada." };
  }

  const delta = newQuantity - variant.stock_quantity;
  if (delta === 0) return { ok: true };

  const { error } = await supabase.rpc("fn_register_stock_movement", {
    p_variant_id: variantId,
    p_type: "ajuste",
    p_quantity: delta,
    p_note: "Ajuste rápido pelo painel de estoque",
    p_reference_type: "manual",
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/estoque");
  revalidatePath("/admin");
  return { ok: true };
}
