import type { Payment } from "mercadopago";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { revalidateStore } from "@/lib/revalidate-store";

export type MpPayment = Awaited<ReturnType<Payment["get"]>>;

/**
 * Leva o status de um pagamento do Mercado Pago para o pedido.
 * Usado pelo webhook e pelo checkout transparente (resposta imediata do
 * cartão e conferência periódica do Pix), sempre com o pagamento buscado
 * direto na API do MP — nunca com dados vindos do navegador.
 *
 * Pagamento recusado não cancela o pedido: no checkout próprio o cliente
 * pode tentar outro cartão ou trocar para Pix/boleto no mesmo pedido.
 */
export async function applyPaymentToOrder(
  supabase: SupabaseClient<Database>,
  payment: MpPayment
): Promise<void> {
  const orderId = payment.external_reference;
  if (!orderId) throw new Error("Pagamento sem external_reference.");

  if (payment.status === "approved") {
    const net = payment.transaction_details?.net_received_amount ?? null;
    const feeFromDetails = (payment.fee_details ?? [])
      .filter((f) => f.fee_payer !== "payer")
      .reduce((sum, f) => sum + (f.amount ?? 0), 0);
    const feeFromNet =
      net !== null && payment.transaction_amount ? payment.transaction_amount - net : 0;
    const fee = feeFromDetails > 0 ? feeFromDetails : Math.max(feeFromNet, 0);

    const { error } = await supabase.rpc("fn_confirm_order_payment", {
      p_order_id: orderId,
      p_mp_payment_id: String(payment.id),
      p_payment_method: payment.payment_type_id ?? null,
      p_fee: fee > 0 ? Math.round(fee * 100) / 100 : null,
      p_net: net,
      p_release_date: payment.money_release_date
        ? payment.money_release_date.slice(0, 10)
        : null,
    });
    if (error) throw error;
    // venda baixou o estoque: renova a vitrine em cache
    revalidateStore();
  } else if (payment.status === "rejected") {
    const { error } = await supabase.rpc("fn_set_order_payment_status", {
      p_order_id: orderId,
      p_payment_status: "rejected",
      p_order_status: "aguardando_pagamento",
    });
    if (error) throw error;
  } else if (payment.status === "cancelled") {
    // Pix/boleto vencido ou cancelado. Só cancela o pedido se este era o
    // pagamento atual dele (um Pix antigo expirando não derruba um novo).
    const { data: order } = await supabase
      .from("orders")
      .select("mp_payment_id")
      .eq("id", orderId)
      .single();
    if (!order?.mp_payment_id || order.mp_payment_id === String(payment.id)) {
      const { error } = await supabase.rpc("fn_set_order_payment_status", {
        p_order_id: orderId,
        p_payment_status: "cancelled",
        p_order_status: "cancelado",
      });
      if (error) throw error;
    }
  } else if (payment.status === "refunded" || payment.status === "charged_back") {
    const { error } = await supabase.rpc("fn_set_order_payment_status", {
      p_order_id: orderId,
      p_payment_status: "refunded",
      p_order_status: "cancelado",
    });
    if (error) throw error;
  }
  // pending / in_process: nada a fazer, o pedido já está como "pending"
}
