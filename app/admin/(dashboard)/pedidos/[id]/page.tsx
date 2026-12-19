import { notFound } from "next/navigation";
import { getOrderById } from "@/lib/data/orders";
import { PaymentStatusBadge } from "@/components/admin/status-badge";
import { OrderStatusSelect } from "@/components/admin/order-status-select";
import { formatBRL, formatDateTime } from "@/lib/format";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = await getOrderById(id);
  if (!order) notFound();

  const address = order.shipping_address;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl">Pedido #{order.order_number}</h1>
          <p className="text-sm text-muted-foreground">
            {formatDateTime(order.created_at)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <PaymentStatusBadge status={order.payment_status} />
          <OrderStatusSelect orderId={order.id} status={order.status} paymentStatus={order.payment_status} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="rounded-lg border border-border bg-background">
          <div className="border-b border-border p-5">
            <h2 className="font-heading text-lg">Itens</h2>
          </div>
          <div className="divide-y divide-border">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between p-4 text-sm">
                <div>
                  <p className="font-medium">{item.product_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.size} · {item.color_name} · {item.quantity}x
                  </p>
                </div>
                <span className="font-medium">
                  {formatBRL(item.unit_price * item.quantity)}
                </span>
              </div>
            ))}
          </div>
          <div className="space-y-1 border-t border-border p-5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatBRL(order.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Frete</span>
              <span>{order.shipping_cost === 0 ? "Grátis" : formatBRL(order.shipping_cost)}</span>
            </div>
            {Number(order.discount ?? 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Desconto Pix</span>
                <span>-{formatBRL(Number(order.discount))}</span>
              </div>
            )}
            {order.payment_option && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Escolhido no checkout</span>
                <span>{order.payment_option === "pix" ? "Pix" : "Cartão ou boleto"}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-medium">
              <span>Total</span>
              <span>{formatBRL(order.total)}</span>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-background p-5">
            <h2 className="font-heading text-lg">Cliente</h2>
            <div className="mt-3 space-y-1 text-sm">
              <p className="font-medium">{order.customer_name}</p>
              <p className="text-muted-foreground">{order.email}</p>
              {order.phone && <p className="text-muted-foreground">{order.phone}</p>}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-background p-5">
            <h2 className="font-heading text-lg">Entrega</h2>
            <div className="mt-3 space-y-0.5 text-sm text-muted-foreground">
              <p>
                {address.street}, {address.number}
                {address.complement ? ` — ${address.complement}` : ""}
              </p>
              <p>{address.neighborhood}</p>
              <p>
                {address.city}/{address.state}
              </p>
              <p>CEP {address.cep}</p>
              {address.document && <p>CPF {address.document.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")}</p>}
            </div>
          </div>

          {order.mp_payment_id && (
            <div className="rounded-lg border border-border bg-background p-5">
              <h2 className="font-heading text-lg">Pagamento</h2>
              <div className="mt-3 space-y-0.5 text-sm text-muted-foreground">
                <p>ID Mercado Pago: {order.mp_payment_id}</p>
                {order.payment_method && <p>Método: {order.payment_method}</p>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
