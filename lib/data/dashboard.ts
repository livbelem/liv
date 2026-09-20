import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";

interface LowStockRow {
  id: string;
  size: string;
  color_name: string;
  stock_quantity: number;
  low_stock_threshold: number;
  product: { name: string } | null;
}

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export async function getDashboardStats() {
  if (!isSupabaseConfigured()) {
    return {
      salesToday: 0,
      ordersToday: 0,
      salesMonth: 0,
      ordersMonth: 0,
      avgTicketMonth: 0,
      pendingOrders: 0,
      lowStock: [] as LowStockRow[],
      recentOrders: [],
    };
  }
  const supabase = await createClient();
  const now = new Date();
  const todayStart = startOfDay(now).toISOString();
  const monthStart = startOfMonth(now).toISOString();

  const [
    { data: paidToday },
    { data: paidMonth },
    { count: pendingOrders },
    { data: lowStockVariants },
    { data: recentOrders },
  ] = await Promise.all([
    supabase
      .from("orders")
      .select("total")
      .eq("payment_status", "approved")
      .gte("created_at", todayStart),
    supabase
      .from("orders")
      .select("total")
      .eq("payment_status", "approved")
      .gte("created_at", monthStart),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("payment_status", "pending"),
    supabase
      .from("product_variants")
      .select("id, size, color_name, stock_quantity, low_stock_threshold, product:products(name)")
      .order("stock_quantity", { ascending: true })
      .limit(50)
      .returns<LowStockRow[]>(),
    supabase
      .from("orders")
      .select("id, order_number, customer_name, total, status, payment_status, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const salesToday = (paidToday ?? []).reduce((s, o) => s + Number(o.total), 0);
  const ordersToday = (paidToday ?? []).length;
  const salesMonth = (paidMonth ?? []).reduce((s, o) => s + Number(o.total), 0);
  const ordersMonth = (paidMonth ?? []).length;
  const avgTicketMonth = ordersMonth > 0 ? salesMonth / ordersMonth : 0;

  const lowStock = (lowStockVariants ?? []).filter(
    (v) => v.stock_quantity <= v.low_stock_threshold
  );

  return {
    salesToday,
    ordersToday,
    salesMonth,
    ordersMonth,
    avgTicketMonth,
    pendingOrders: pendingOrders ?? 0,
    lowStock,
    recentOrders: recentOrders ?? [],
  };
}

export async function getSalesLast14Days() {
  const since = new Date();
  since.setDate(since.getDate() - 13);
  since.setHours(0, 0, 0, 0);

  const days: { date: string; total: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(since);
    d.setDate(d.getDate() + i);
    days.push({ date: d.toISOString().slice(0, 10), total: 0 });
  }

  if (!isSupabaseConfigured()) return days;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("total, created_at")
    .eq("payment_status", "approved")
    .gte("created_at", since.toISOString());

  if (error) throw error;

  for (const order of data ?? []) {
    const key = order.created_at.slice(0, 10);
    const day = days.find((d) => d.date === key);
    if (day) day.total += Number(order.total);
  }

  return days;
}

export async function getTopSellingProducts(limit = 5) {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();

  const { data: approvedOrders, error: ordersError } = await supabase
    .from("orders")
    .select("id")
    .eq("payment_status", "approved");

  if (ordersError) throw ordersError;
  if (!approvedOrders || approvedOrders.length === 0) return [];

  const { data, error } = await supabase
    .from("order_items")
    .select("product_name, quantity")
    .in(
      "order_id",
      approvedOrders.map((o) => o.id)
    );

  if (error) throw error;

  const totals = new Map<string, number>();
  for (const item of data ?? []) {
    totals.set(
      item.product_name,
      (totals.get(item.product_name) ?? 0) + item.quantity
    );
  }

  return Array.from(totals.entries())
    .map(([name, quantity]) => ({ name, quantity }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, limit);
}
