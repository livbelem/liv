import { Badge } from "@/components/ui/badge";
import type { OrderStatus, PaymentStatus } from "@/lib/database.types";

const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  aguardando_pagamento: "Aguardando pagamento",
  pago: "Pago",
  em_preparacao: "Em preparação",
  enviado: "Enviado",
  entregue: "Entregue",
  cancelado: "Cancelado",
};

const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "Pendente",
  approved: "Aprovado",
  rejected: "Rejeitado",
  refunded: "Estornado",
  cancelled: "Cancelado",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const variant =
    status === "pago" || status === "entregue"
      ? "default"
      : status === "cancelado"
        ? "destructive"
        : "secondary";

  return <Badge variant={variant}>{ORDER_STATUS_LABEL[status]}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const variant =
    status === "approved"
      ? "default"
      : status === "rejected" || status === "cancelled"
        ? "destructive"
        : "secondary";

  return <Badge variant={variant}>{PAYMENT_STATUS_LABEL[status]}</Badge>;
}
