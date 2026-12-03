"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { purchaseSchema, type PurchaseInput } from "@/lib/validations/stock";
import { revalidateStore } from "@/lib/revalidate-store";

export interface ActionResult {
  ok: boolean;
  error?: string;
  id?: string;
}

export async function createPurchase(input: PurchaseInput): Promise<ActionResult> {
  const parsed = purchaseSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const supabase = await createClient();
  const total = parsed.data.items.reduce((s, i) => s + i.quantity * i.unitCost, 0);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: purchase, error } = await supabase
    .from("purchases")
    .insert({
      supplier_id: parsed.data.supplierId || null,
      notes: parsed.data.notes || null,
      payment_due_date: parsed.data.paymentDueDate || null,
      total,
      created_by: user?.id,
    })
    .select("id")
    .single();

  if (error || !purchase) {
    return { ok: false, error: error?.message ?? "Não foi possível criar a compra." };
  }

  const { error: itemsError } = await supabase.from("purchase_items").insert(
    parsed.data.items.map((i) => ({
      purchase_id: purchase.id,
      variant_id: i.variantId,
      quantity: i.quantity,
      unit_cost: i.unitCost,
    }))
  );

  if (itemsError) return { ok: false, error: itemsError.message };

  revalidatePath("/admin/compras");
  return { ok: true, id: purchase.id };
}

export async function receivePurchase(purchaseId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("fn_receive_purchase", {
    p_purchase_id: purchaseId,
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/compras");
  revalidatePath("/admin/estoque");
  revalidatePath("/admin");
  // estoque mudou: renova a vitrine em cache (disponibilidade / "Esgotado")
  revalidateStore();
  return { ok: true };
}
