import type { OrderStatus, PaymentStatus } from "@/lib/database.types";

/*
 * Colunas do quadro de pedidos (Painel → Pedidos). Cada coluna corresponde a
 * um status do pedido; "Carrinhos abandonados" é o "aguardando pagamento"
 * que passou do prazo sem pagar (o Pix expira em 30 min).
 */

export const ABANDONED_AFTER_MS = 60 * 60 * 1000;

export type BoardColumnId =
  | "abandonado"
  | "aguardando_pagamento"
  | "pago"
  | "em_preparacao"
  | "enviado"
  | "entregue"
  | "cancelado";

export interface BoardColumn {
  id: BoardColumnId;
  title: string;
  hint: string;
  /** status gravado ao soltar um card nesta coluna */
  status: OrderStatus;
  /** coluna de pedidos já pagos */
  paid: boolean;
}

export const BOARD_COLUMNS: BoardColumn[] = [
  {
    id: "abandonado",
    title: "Carrinhos abandonados",
    hint: "Sem pagamento há mais de 1h",
    status: "aguardando_pagamento",
    paid: false,
  },
  {
    id: "aguardando_pagamento",
    title: "Aguardando pagamento",
    hint: "Pedido feito, pagamento em aberto",
    status: "aguardando_pagamento",
    paid: false,
  },
  { id: "pago", title: "Pagos", hint: "Pagamento confirmado", status: "pago", paid: true },
  {
    id: "em_preparacao",
    title: "Em preparação",
    hint: "Separando e embalando",
    status: "em_preparacao",
    paid: true,
  },
  { id: "enviado", title: "Enviados", hint: "A caminho do cliente", status: "enviado", paid: true },
  { id: "entregue", title: "Entregues", hint: "Pedido finalizado", status: "entregue", paid: true },
  {
    id: "cancelado",
    title: "Cancelados",
    hint: "Cancelados, expirados ou estornados",
    status: "cancelado",
    paid: false,
  },
];

export function columnFor(
  order: { status: OrderStatus; created_at: string },
  now: number
): BoardColumnId {
  if (order.status === "aguardando_pagamento") {
    return now - Date.parse(order.created_at) > ABANDONED_AFTER_MS
      ? "abandonado"
      : "aguardando_pagamento";
  }
  return order.status;
}

/**
 * Se um card pode ir para a coluna. Mantém o pedido coerente com o pagamento:
 * - pedido não pago não entra nas colunas de pago (use "Registrar pagamento",
 *   que também baixa o estoque e lança no financeiro);
 * - pedido pago não volta para "aguardando pagamento".
 */
export function canMoveTo(
  order: { payment_status: PaymentStatus; status: OrderStatus },
  column: BoardColumn
): { ok: true } | { ok: false; reason: string } {
  const isPaid = order.payment_status === "approved";
  if (column.status === "cancelado") return { ok: true };
  if (column.paid && !isPaid) {
    return {
      ok: false,
      reason: "Este pedido ainda não foi pago. Abra o pedido e use \"Registrar pagamento\".",
    };
  }
  if (!column.paid && isPaid) {
    return { ok: false, reason: "Pedido já pago não volta para aguardando pagamento." };
  }
  if (order.status === "cancelado" && !isPaid && column.status !== "aguardando_pagamento") {
    return { ok: false, reason: "Pedido cancelado sem pagamento." };
  }
  return { ok: true };
}

export const MANUAL_PAYMENT_METHODS = [
  { value: "pix", label: "Pix" },
  { value: "dinheiro", label: "Dinheiro" },
  { value: "cartao", label: "Cartão (maquininha)" },
  { value: "link", label: "Link de pagamento" },
  { value: "outro", label: "Outro" },
] as const;

export type ManualPaymentMethod = (typeof MANUAL_PAYMENT_METHODS)[number]["value"];

export function paymentMethodLabel(method: string | null | undefined): string | null {
  if (!method) return null;
  const manual = method.startsWith("manual_") ? method.slice(7) : null;
  if (manual) {
    const found = MANUAL_PAYMENT_METHODS.find((m) => m.value === manual);
    return `${found?.label ?? manual} (manual)`;
  }
  const mp: Record<string, string> = {
    bank_transfer: "Pix",
    credit_card: "Cartão de crédito",
    debit_card: "Cartão de débito",
    ticket: "Boleto",
    account_money: "Saldo Mercado Pago",
  };
  return mp[method] ?? method;
}
