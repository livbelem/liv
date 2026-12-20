"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ExternalLink, ImageOff, MessageCircle, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/admin/status-badge";
import { OrderStatusSelect } from "@/components/admin/order-status-select";
import { markOrderPaidManually } from "@/app/admin/(dashboard)/pedidos/actions";
import { formatBRL, formatDateTime } from "@/lib/format";
import {
  MANUAL_PAYMENT_METHODS,
  paymentMethodLabel,
  type ManualPaymentMethod,
} from "@/lib/order-board";
import type { BoardOrder } from "@/lib/data/orders";

function formatCpf(cpf: string) {
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

function formatPhone(phone: string) {
  return phone.replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3");
}

export function OrderDetailDialog({
  order,
  onOpenChange,
}: {
  order: BoardOrder | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={!!order} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
        {order && <OrderDetail order={order} />}
      </DialogContent>
    </Dialog>
  );
}

function OrderDetail({ order }: { order: BoardOrder }) {
  const address = order.shipping_address;
  const isPickup = address.street === "Retirada na loja";
  const method = paymentMethodLabel(order.payment_method);
  const canRegisterPayment = order.payment_status !== "approved" && order.status !== "cancelado";

  return (
    <div className="space-y-5">
      <DialogHeader>
        <div className="flex flex-wrap items-center gap-2 pr-8">
          <DialogTitle className="text-xl">Pedido #{order.order_number}</DialogTitle>
          <OrderStatusBadge status={order.status} />
          <PaymentStatusBadge status={order.payment_status} />
        </div>
        <DialogDescription>Criado em {formatDateTime(order.created_at)}</DialogDescription>
      </DialogHeader>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
        <span className="text-sm text-muted-foreground">Status do pedido</span>
        <OrderStatusSelect key={`${order.id}-${order.status}`} orderId={order.id} status={order.status} paymentStatus={order.payment_status} />
        <Button asChild variant="outline" size="sm" className="ml-auto">
          <Link href={`/admin/pedidos/${order.id}`}>
            Abrir página <ExternalLink className="size-3.5" />
          </Link>
        </Button>
      </div>

      {canRegisterPayment && <RegisterPayment orderId={order.id} />}

      <div className="grid gap-5 md:grid-cols-[3fr_2fr]">
        <div className="rounded-lg border border-border">
          <h3 className="border-b border-border px-4 py-3 font-heading">Itens</h3>
          <ul className="divide-y divide-border">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                {item.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.image}
                    alt={item.product_name}
                    loading="lazy"
                    className="size-14 shrink-0 rounded-md border border-border object-cover"
                  />
                ) : (
                  <div className="flex size-14 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                    <ImageOff className="size-4" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{item.product_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.size} · {item.color_name} · {item.quantity}x {formatBRL(Number(item.unit_price))}
                  </p>
                </div>
                <span className="font-medium tabular-nums">
                  {formatBRL(Number(item.unit_price) * item.quantity)}
                </span>
              </li>
            ))}
          </ul>
          <div className="space-y-1 border-t border-border px-4 py-3 text-sm">
            <Line label="Subtotal" value={formatBRL(Number(order.subtotal))} />
            <Line
              label="Frete"
              value={Number(order.shipping_cost) === 0 ? "Grátis" : formatBRL(Number(order.shipping_cost))}
            />
            {Number(order.discount ?? 0) > 0 && (
              <Line label="Desconto" value={`-${formatBRL(Number(order.discount))}`} />
            )}
            <div className="flex justify-between pt-1 text-base font-medium">
              <span>Total</span>
              <span>{formatBRL(Number(order.total))}</span>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <Box title="Cliente">
            <p className="font-medium text-foreground">{order.customer_name}</p>
            {order.email && <p>{order.email}</p>}
            {order.phone && (
              <p className="flex items-center gap-2">
                {formatPhone(order.phone)}
                <a
                  href={`https://wa.me/55${order.phone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-emerald-700 hover:underline"
                >
                  <MessageCircle className="size-3.5" /> WhatsApp
                </a>
              </p>
            )}
            {address.document && <p>CPF {formatCpf(address.document)}</p>}
          </Box>

          <Box title="Entrega">
            {isPickup ? (
              <p>Retirada na loja</p>
            ) : (
              <>
                <p>
                  {address.street}, {address.number}
                  {address.complement ? ` — ${address.complement}` : ""}
                </p>
                {address.neighborhood && <p>{address.neighborhood}</p>}
                {(address.city || address.state) && (
                  <p>
                    {address.city}/{address.state}
                  </p>
                )}
                {address.cep && <p>CEP {address.cep}</p>}
              </>
            )}
          </Box>

          <Box title="Pagamento">
            {order.payment_option && (
              <p>Escolhido no checkout: {order.payment_option === "pix" ? "Pix" : "Cartão ou boleto"}</p>
            )}
            {method && <p>Forma: {method}</p>}
            {order.mp_payment_id && order.mp_payment_id !== "manual" && (
              <p>ID Mercado Pago: {order.mp_payment_id}</p>
            )}
            {order.mp_fee != null && Number(order.mp_fee) > 0 && (
              <p>Taxa MP: {formatBRL(Number(order.mp_fee))}</p>
            )}
            {order.mp_net_amount != null && <p>Líquido: {formatBRL(Number(order.mp_net_amount))}</p>}
            {!method && !order.payment_option && <p>—</p>}
          </Box>
        </div>
      </div>
    </div>
  );
}

function RegisterPayment({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [method, setMethod] = useState<ManualPaymentMethod>("pix");
  const [loading, setLoading] = useState(false);

  async function register() {
    if (!confirm("Confirmar que o pagamento deste pedido foi recebido? O estoque será baixado e a venda lançada no financeiro.")) return;
    setLoading(true);
    const res = await markOrderPaidManually(orderId, method);
    setLoading(false);
    if (!res.ok) {
      toast.error(res.error ?? "Não foi possível registrar o pagamento.");
      return;
    }
    toast.success("Pagamento registrado.");
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-500/40 bg-amber-50 p-3 text-sm text-amber-950">
      <Wallet className="size-4" />
      <span>Recebeu o pagamento por fora do site?</span>
      <select
        value={method}
        onChange={(e) => setMethod(e.target.value as ManualPaymentMethod)}
        className="h-8 rounded-md border border-input bg-background px-2 text-base md:text-sm"
      >
        {MANUAL_PAYMENT_METHODS.map((m) => (
          <option key={m.value} value={m.value}>
            {m.label}
          </option>
        ))}
      </select>
      <Button size="sm" onClick={register} disabled={loading} className="ml-auto">
        {loading ? "Registrando..." : "Registrar pagamento"}
      </Button>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span>{value}</span>
    </div>
  );
}

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border p-4">
      <h3 className="font-heading">{title}</h3>
      <div className="mt-2 space-y-0.5 text-sm text-muted-foreground">{children}</div>
    </div>
  );
}
