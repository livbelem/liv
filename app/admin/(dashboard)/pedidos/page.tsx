import { getOrdersWithItems, getProductsForPos } from "@/lib/data/orders";
import { OrdersBoard } from "@/components/admin/orders/orders-board";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const [{ orders, fetchedAt }, products] = await Promise.all([
    getOrdersWithItems(),
    getProductsForPos(),
  ]);

  return <OrdersBoard orders={orders} products={products} now={fetchedAt} />;
}
