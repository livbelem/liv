import { NextResponse, type NextRequest } from "next/server";
import crypto from "node:crypto";
import { getPaymentClient } from "@/lib/mercadopago";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidateStore } from "@/lib/revalidate-store";

/**
 * Valida a assinatura HMAC enviada pelo Mercado Pago (cabeçalho x-signature),
 * conforme https://www.mercadopago.com.br/developers/pt/docs/checkout-api/webhooks#editor_3
 * Só é aplicado se MERCADOPAGO_WEBHOOK_SECRET estiver configurado — sem o
 * secret ainda validamos a notificação re-buscando o pagamento na API do MP
 * (nunca confiamos no corpo do webhook diretamente).
 */
function isSignatureValid(request: NextRequest, dataId: string): boolean {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) return true;

  const signatureHeader = request.headers.get("x-signature");
  const requestId = request.headers.get("x-request-id");
  if (!signatureHeader || !requestId) return false;

  const parts = Object.fromEntries(
    signatureHeader.split(",").map((p) => {
      const [key, value] = p.split("=");
      return [key?.trim(), value?.trim()];
    })
  );
  const ts = parts.ts;
  const hash = parts.v1;
  if (!ts || !hash) return false;

  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(manifest)
    .digest("hex");

  const expectedBuf = Buffer.from(expected);
  const hashBuf = Buffer.from(hash);
  // timingSafeEqual lança erro se os tamanhos forem diferentes
  if (expectedBuf.length !== hashBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, hashBuf);
}

export async function POST(request: NextRequest) {
  const url = new URL(request.url);
  let paymentId =
    url.searchParams.get("data.id") ?? url.searchParams.get("id");
  let type = url.searchParams.get("type") ?? url.searchParams.get("topic");

  if (!paymentId) {
    try {
      const body = await request.json();
      paymentId = body?.data?.id ?? null;
      type = type ?? body?.type ?? null;
    } catch {
      // corpo vazio/ inválido — segue com o que veio na query string
    }
  }

  if (type && type !== "payment") {
    return NextResponse.json({ received: true });
  }

  if (!paymentId) {
    return NextResponse.json({ error: "missing payment id" }, { status: 400 });
  }

  if (!isSignatureValid(request, paymentId)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  try {
    const payment = await getPaymentClient().get({ id: paymentId });
    const orderId = payment.external_reference;

    if (!orderId) {
      return NextResponse.json({ error: "missing external_reference" }, { status: 400 });
    }

    const supabase = createAdminClient();

    if (payment.status === "approved") {
      const net = payment.transaction_details?.net_received_amount ?? null;
      const feeFromDetails = (payment.fee_details ?? [])
        .filter((f) => f.fee_payer !== "payer")
        .reduce((sum, f) => sum + (f.amount ?? 0), 0);
      const feeFromNet =
        net !== null && payment.transaction_amount
          ? payment.transaction_amount - net
          : 0;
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
    } else if (payment.status === "rejected" || payment.status === "cancelled") {
      const { error } = await supabase.rpc("fn_set_order_payment_status", {
        p_order_id: orderId,
        p_payment_status: payment.status,
        p_order_status: "cancelado",
      });
      if (error) throw error;
    } else if (payment.status === "refunded" || payment.status === "charged_back") {
      const { error } = await supabase.rpc("fn_set_order_payment_status", {
        p_order_id: orderId,
        p_payment_status: "refunded",
        p_order_status: "cancelado",
      });
      if (error) throw error;
    }
    // pending / in_process: nada a fazer, o pedido já nasce como "pending"

    if (payment.status === "approved") {
      // venda baixou o estoque: renova a vitrine em cache
      revalidateStore();
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Erro ao processar webhook do Mercado Pago", err);
    return NextResponse.json({ error: "internal error" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
