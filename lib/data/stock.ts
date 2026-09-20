import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import type { StockMovementType } from "@/lib/database.types";

interface MovementRow {
  id: string;
  type: StockMovementType;
  quantity: number;
  note: string | null;
  reference_type: string | null;
  created_at: string;
  variant: {
    size: string;
    color_name: string;
    product: { name: string } | null;
  } | null;
}

interface VariantOptionRow {
  id: string;
  size: string;
  color_name: string;
  stock_quantity: number;
  product: { name: string } | null;
}

interface LowStockRow {
  id: string;
  size: string;
  color_name: string;
  stock_quantity: number;
  low_stock_threshold: number;
  product: { name: string; slug: string } | null;
}

export async function getStockMovements(limit = 100) {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("stock_movements")
    .select(
      "id, type, quantity, note, reference_type, created_at, variant:product_variants(size, color_name, product:products(name))"
    )
    .order("created_at", { ascending: false })
    .limit(limit)
    .returns<MovementRow[]>();

  if (error) throw error;
  return data;
}

export async function getVariantsForSelect() {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_variants")
    .select("id, size, color_name, stock_quantity, product:products(name)")
    .order("product_id")
    .returns<VariantOptionRow[]>();

  if (error) throw error;
  return data;
}

export async function getLowStockVariants() {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_variants")
    .select(
      "id, size, color_name, stock_quantity, low_stock_threshold, product:products(name, slug)"
    )
    .order("stock_quantity", { ascending: true })
    .returns<LowStockRow[]>();

  if (error) throw error;
  return (data ?? []).filter((v) => v.stock_quantity <= v.low_stock_threshold);
}
