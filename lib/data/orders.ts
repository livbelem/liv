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
