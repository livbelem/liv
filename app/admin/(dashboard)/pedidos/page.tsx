import { getOrdersWithItems, getVariantsForManualOrder } from "@/lib/data/orders";
import { OrdersBoard } from "@/components/admin/orders/orders-board";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const [{ orders, fetchedAt }, variants] = await Promise.all([
    getOrdersWithItems(),
    getVariantsForManualOrder(),
  ]);

  return <OrdersBoard orders={orders} variants={variants} now={fetchedAt} />;
}
