import Link from "next/link";
import { getOrders } from "@/lib/data/orders";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/admin/status-badge";
import { formatBRL, formatDateTime } from "@/lib/format";

export default async function AdminOrdersPage() {
  const orders = await getOrders();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl">Pedidos</h1>
        <p className="text-sm text-muted-foreground">
          Todos os pedidos realizados na loja.
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-background">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="p-4">Pedido</th>
              <th className="p-4">Cliente</th>
              <th className="p-4">Data</th>
              <th className="p-4">Total</th>
              <th className="p-4">Status</th>
              <th className="p-4">Pagamento</th>
            </tr>
          </thead>
          <tbody>
            {(orders ?? []).map((o) => (
              <tr key={o.id} className="border-b border-border/60 last:border-0">
                <td className="p-4">
                  <Link
                    href={`/admin/pedidos/${o.id}`}
                    className="font-medium hover:underline"
                  >
                    #{o.order_number}
                  </Link>
                </td>
                <td className="p-4">{o.customer_name}</td>
                <td className="p-4 text-muted-foreground">{formatDateTime(o.created_at)}</td>
                <td className="p-4 font-medium">{formatBRL(o.total)}</td>
                <td className="p-4">
                  <OrderStatusBadge status={o.status} />
                </td>
                <td className="p-4">
                  <PaymentStatusBadge status={o.payment_status} />
                </td>
              </tr>
            ))}
            {(orders ?? []).length === 0 && (
              <tr>
                <td colSpan={6} className="p-8 text-center text-sm text-muted-foreground">
                  Nenhum pedido ainda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
