import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import type { Purchase } from "@/lib/database.types";

interface PurchaseListRow extends Purchase {
  supplier: { name: string } | null;
}

interface PurchaseDetailRow extends Purchase {
  supplier: { name: string } | null;
  items: {
    id: string;
    quantity: number;
    unit_cost: number;
    variant: {
      size: string;
      color_name: string;
      product: { name: string } | null;
    } | null;
  }[];
}

export async function getPurchases() {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("purchases")
    .select("*, supplier:suppliers(name)")
    .order("created_at", { ascending: false })
    .returns<PurchaseListRow[]>();

  if (error) throw error;
  return data;
}

export async function getSuppliers() {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("suppliers")
    .select("*")
    .order("name");

  if (error) throw error;
  return data;
}

export async function getPurchaseById(id: string) {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("purchases")
    .select(
      "*, supplier:suppliers(name), items:purchase_items(id, quantity, unit_cost, variant:product_variants(size, color_name, product:products(name)))"
    )
    .eq("id", id)
    .single()
    .returns<PurchaseDetailRow>();

  if (error) return null;
  return data;
}
