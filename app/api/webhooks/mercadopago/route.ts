import { NextResponse, type NextRequest } from "next/server";
import crypto from "node:crypto";
import { getPaymentClient } from "@/lib/mercadopago";
import { createAdminClient } from "@/lib/supabase/admin";
import { applyPaymentToOrder } from "@/lib/payments/apply-payment";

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
    if (!payment.external_reference) {
      return NextResponse.json({ error: "missing external_reference" }, { status: 400 });
    }

    await applyPaymentToOrder(createAdminClient(), payment);

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Erro ao processar webhook do Mercado Pago", err);
    return NextResponse.json({ error: "internal error" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
