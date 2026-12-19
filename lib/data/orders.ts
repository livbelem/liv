import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import type { Order, OrderItem, OrderStatus } from "@/lib/database.types";

export async function getOrders(status?: OrderStatus) {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (status) query = query.eq("status", status);

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function getOrderById(
  id: string
): Promise<(Order & { items: OrderItem[] }) | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("*, items:order_items(*)")
    .eq("id", id)
    .single()
    .returns<Order & { items: OrderItem[] }>();

  if (error) return null;
  return data;
}

export type BoardOrder = Order & { items: OrderItem[] };

/** Pedidos com itens para o quadro (Painel → Pedidos) e a hora da leitura. */
export async function getOrdersWithItems(): Promise<{ orders: BoardOrder[]; fetchedAt: number }> {
  const fetchedAt = Date.now();
  if (!isSupabaseConfigured()) return { orders: [], fetchedAt };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("*, items:order_items(*)")
    .order("created_at", { ascending: false })
    .limit(500)
    .returns<BoardOrder[]>();
  if (error) throw error;
  return { orders: data ?? [], fetchedAt };
}

export interface ManualOrderVariant {
  id: string;
  label: string;
  price: number;
  stock: number;
}

interface VariantPriceRow {
  id: string;
  size: string;
  color_name: string;
  stock_quantity: number;
  price_override: number | null;
  product: { name: string; base_price: number; status: string } | null;
}

/** Produtos para o pedido manual: nome, variação, preço e estoque. */
export async function getVariantsForManualOrder(): Promise<ManualOrderVariant[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_variants")
    .select("id, size, color_name, stock_quantity, price_override, product:products(name, base_price, status)")
    .returns<VariantPriceRow[]>();
  if (error) throw error;
  return (data ?? [])
    .filter((v) => v.product && v.product.status !== "archived")
    .map((v) => ({
      id: v.id,
      label: `${v.product!.name} — ${v.size}/${v.color_name}`,
      price: Number(v.price_override ?? v.product!.base_price),
      stock: v.stock_quantity,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}
