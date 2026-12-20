"use server";

import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPaymentClient } from "@/lib/mercadopago";
import { applyPaymentToOrder, type MpPayment } from "@/lib/payments/apply-payment";
import { getStoreSettings } from "@/lib/data/store-settings";
import { cardInstallmentsCap } from "@/lib/store-settings";

/*
 * Checkout transparente: o cliente paga dentro do site da LIV.
 * O valor cobrado é sempre o total gravado no pedido (calculado no servidor
 * em createOrder), nunca um valor vindo do navegador.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PIX_MINUTES = 30;
/** Boleto desligado por enquanto (a loja aceita Pix e cartão). Mude para true para reativar. */
const BOLETO_ENABLED = false;

export interface PixData {
  qrCode: string;
  qrCodeBase64: string;
  expiresAt: string | null;
  ticketUrl: string | null;
}

export interface BoletoData {
  url: string | null;
  digitableLine: string | null;
  expiresAt: string | null;
}

export type PaymentActionResult =
  | { ok: true; status: "approved" }
  | { ok: true; status: "pending"; pix?: PixData; boleto?: BoletoData }
  | { ok: false; error: string };

async function loadOrder(orderId: string) {
  if (typeof orderId !== "string" || !UUID_RE.test(orderId)) return null;
  const supabase = createAdminClient();
  const { data: order } = await supabase.from("orders").select("*").eq("id", orderId).single();
  if (!order) return null;
  const { data: items } = await supabase
    .from("order_items")
    .select("product_name, size, color_name, quantity, unit_price, variant_id")
    .eq("order_id", orderId);
  return { order: { ...order, order_items: items ?? [] }, supabase };
}

type LoadedOrder = NonNullable<Awaited<ReturnType<typeof loadOrder>>>["order"];

function splitName(full: string) {
  const parts = full.trim().split(/\s+/);
  return { first_name: parts[0] ?? full, last_name: parts.slice(1).join(" ") || parts[0] || full };
}

function siteUrl() {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

/** notification_url só é aceita pelo MP com endereço público (https). */
function notificationUrl() {
  const url = siteUrl();
  return url.startsWith("https://") ? `${url}/api/webhooks/mercadopago` : undefined;
}

/** Data no formato que o MP espera (yyyy-MM-ddTHH:mm:ss.SSS-03:00), horário de Brasília. */
function brDate(date: Date) {
  const local = new Date(date.getTime() - 3 * 60 * 60 * 1000);
  return local.toISOString().replace("Z", "-03:00");
}

function description(order: LoadedOrder) {
  return `Pedido #${order.order_number} - LIV Moda Casual`;
}

function additionalInfo(order: LoadedOrder) {
  const addr = order.shipping_address;
  return {
    items: (order.order_items ?? []).map((i) => ({
      id: i.variant_id ?? "item",
      title: `${i.product_name} - ${i.size}/${i.color_name}`,
      quantity: i.quantity,
      unit_price: Number(i.unit_price),
      category_id: "fashion",
    })),
    payer: {
      ...splitName(order.customer_name),
      ...(order.phone && {
        phone: { area_code: order.phone.slice(0, 2), number: order.phone.slice(2) },
      }),
    },
    shipments: {
      receiver_address: {
        zip_code: addr.cep.replace(/\D/g, ""),
        street_name: addr.street,
        street_number: addr.number,
        city_name: addr.city,
        state_name: addr.state,
      },
    },
  };
}

function payerBase(order: LoadedOrder) {
  const cpf = order.shipping_address.document;
  return {
    email: order.email,
    ...splitName(order.customer_name),
    ...(cpf && { identification: { type: "CPF", number: cpf } }),
  };
}

function pixFrom(payment: MpPayment): PixData | null {
  const data = payment.point_of_interaction?.transaction_data;
  if (!data?.qr_code || !data.qr_code_base64) return null;
  return {
    qrCode: data.qr_code,
    qrCodeBase64: data.qr_code_base64,
    expiresAt: payment.date_of_expiration ?? null,
    ticketUrl: data.ticket_url ?? null,
  };
}

function boletoFrom(payment: MpPayment): BoletoData {
  return {
    url: payment.transaction_details?.external_resource_url ?? null,
    digitableLine: payment.transaction_details?.digitable_line ?? null,
    expiresAt: payment.date_of_expiration ?? null,
  };
}

/** Mensagem amigável para os erros mais comuns da API do MP. */
function mpErrorMessage(err: unknown, fallback: string): string {
  const raw = JSON.stringify(err ?? "").toLowerCase();
  if (raw.includes("without key enabled") || raw.includes("qr render")) {
    return "O Pix está indisponível no momento. Escolha outra forma de pagamento.";
  }
  if (raw.includes("identification") || raw.includes("cpf")) {
    return "Confira o CPF informado e tente novamente.";
  }
  return fallback;
}

/** Motivo da recusa do cartão (status_detail do MP) em português. */
function rejectionMessage(detail?: string | null): string {
  switch (detail) {
    case "cc_rejected_insufficient_amount":
      return "Saldo ou limite insuficiente. Tente outro cartão ou pague com Pix.";
    case "cc_rejected_bad_filled_security_code":
      return "Código de segurança (CVV) incorreto.";
    case "cc_rejected_bad_filled_date":
      return "Data de validade incorreta.";
    case "cc_rejected_bad_filled_card_number":
    case "cc_rejected_bad_filled_other":
      return "Confira os dados do cartão.";
    case "cc_rejected_call_for_authorize":
      return "O banco pediu autorização. Ligue para o emissor do cartão e tente de novo.";
    case "cc_rejected_card_disabled":
      return "Cartão inativo. Ligue para o emissor para ativá-lo.";
    case "cc_rejected_duplicated_payment":
      return "Pagamento duplicado. Se já pagou, aguarde a confirmação.";
    case "cc_rejected_high_risk":
    case "rejected_by_regulations":
      return "Pagamento recusado por segurança. Tente outro cartão ou pague com Pix.";
    case "cc_rejected_max_attempts":
      return "Limite de tentativas atingido. Use outro cartão ou pague com Pix.";
    default:
      return "Pagamento recusado. Tente outro cartão ou pague com Pix.";
  }
}

/** Pagamento atual do pedido (último criado pelo checkout próprio), se houver. */
async function currentPayment(order: LoadedOrder): Promise<MpPayment | null> {
  if (!order.mp_payment_id) return null;
  try {
    return await getPaymentClient().get({ id: order.mp_payment_id });
  } catch {
    return null;
  }
}

async function rememberPayment(
  supabase: ReturnType<typeof createAdminClient>,
  orderId: string,
  payment: MpPayment
) {
  await supabase
    .from("orders")
    .update({ mp_payment_id: String(payment.id), payment_method: payment.payment_type_id ?? null })
    .eq("id", orderId)
    .neq("payment_status", "approved");
}

function closedOrderError(order: LoadedOrder): PaymentActionResult | null {
  if (order.payment_status === "approved") return { ok: true, status: "approved" };
  if (order.status === "cancelado" || order.payment_status === "refunded") {
    return { ok: false, error: "Este pedido foi cancelado. Volte à sacola para fazer um novo." };
  }
  return null;
}

// ---------------------------------------------------------------- Pix

export async function payOrderWithPix(orderId: string): Promise<PaymentActionResult> {
  const loaded = await loadOrder(orderId);
  if (!loaded) return { ok: false, error: "Pedido não encontrado." };
  const { order, supabase } = loaded;
  const closed = closedOrderError(order);
  if (closed) return closed;
  if (order.payment_option !== "pix") {
    return { ok: false, error: "Este pedido foi feito para cartão ou boleto." };
  }

  // reaproveita o QR ainda válido (recarregar a página não gera outro Pix)
  const existing = await currentPayment(order);
  if (existing) {
    if (existing.status === "approved") {
      await applyPaymentToOrder(supabase, existing);
      return { ok: true, status: "approved" };
    }
    const expires = existing.date_of_expiration ? Date.parse(existing.date_of_expiration) : 0;
    const pix = existing.payment_method_id === "pix" ? pixFrom(existing) : null;
    if (existing.status === "pending" && pix && expires - Date.now() > 60_000) {
      return { ok: true, status: "pending", pix };
    }
  }

  try {
    const payment = await getPaymentClient().create({
      body: {
        transaction_amount: Number(order.total),
        payment_method_id: "pix",
        description: description(order),
        external_reference: order.id,
        notification_url: notificationUrl(),
        date_of_expiration: brDate(new Date(Date.now() + PIX_MINUTES * 60_000)),
        payer: payerBase(order),
        additional_info: additionalInfo(order),
      },
      requestOptions: { idempotencyKey: randomUUID() },
    });
    const pix = pixFrom(payment);
    if (!pix) {
      console.error("Pix criado sem QR Code", payment.id, payment.status_detail);
      return {
        ok: false,
        error: "O Pix está indisponível no momento. Escolha outra forma de pagamento.",
      };
    }
    await rememberPayment(supabase, order.id, payment);
    return { ok: true, status: "pending", pix };
  } catch (err) {
    console.error("Falha ao criar Pix no Mercado Pago", err);
    return { ok: false, error: mpErrorMessage(err, "Não foi possível gerar o Pix. Tente novamente.") };
  }
}

// ---------------------------------------------------------------- Cartão

export interface CardFormData {
  token: string;
  issuer_id?: string | number;
  payment_method_id: string;
  installments: number;
  payer?: { email?: string; identification?: { type?: string; number?: string } };
}

export async function payOrderWithCard(
  orderId: string,
  data: CardFormData
): Promise<PaymentActionResult> {
  const loaded = await loadOrder(orderId);
  if (!loaded) return { ok: false, error: "Pedido não encontrado." };
  const { order, supabase } = loaded;
  const closed = closedOrderError(order);
  if (closed) return closed;
  if (order.payment_option === "pix") {
    return { ok: false, error: "Este pedido tem desconto de Pix e deve ser pago com Pix." };
  }

  const installments = Number(data?.installments);
  if (!data?.token || typeof data.token !== "string" || !data.payment_method_id) {
    return { ok: false, error: "Dados do cartão incompletos." };
  }
  const { settings } = await getStoreSettings(supabase);
  const cap = cardInstallmentsCap(Number(order.subtotal), settings);
  if (!Number.isInteger(installments) || installments < 1 || installments > cap) {
    return { ok: false, error: `Escolha até ${cap} parcelas.` };
  }

  const identification = data.payer?.identification?.number
    ? {
        type: data.payer.identification.type ?? "CPF",
        number: String(data.payer.identification.number).replace(/\D/g, ""),
      }
    : undefined;

  try {
    const payment = await getPaymentClient().create({
      body: {
        transaction_amount: Number(order.total),
        token: data.token,
        installments,
        payment_method_id: String(data.payment_method_id),
        ...(data.issuer_id && { issuer_id: Number(data.issuer_id) }),
        description: description(order),
        statement_descriptor: "LIV MODA",
        external_reference: order.id,
        notification_url: notificationUrl(),
        payer: {
          ...payerBase(order),
          email: data.payer?.email || order.email,
          ...(identification && { identification }),
        },
        additional_info: additionalInfo(order),
      },
      requestOptions: { idempotencyKey: randomUUID() },
    });

    await rememberPayment(supabase, order.id, payment);
    await applyPaymentToOrder(supabase, payment);

    if (payment.status === "approved") return { ok: true, status: "approved" };
    if (payment.status === "in_process" || payment.status === "pending") {
      return { ok: true, status: "pending" };
    }
    return { ok: false, error: rejectionMessage(payment.status_detail) };
  } catch (err) {
    console.error("Falha ao processar cartão no Mercado Pago", err);
    return {
      ok: false,
      error: mpErrorMessage(err, "Não foi possível processar o cartão. Confira os dados e tente novamente."),
    };
  }
}

// ---------------------------------------------------------------- Boleto

export async function payOrderWithBoleto(orderId: string): Promise<PaymentActionResult> {
  if (!BOLETO_ENABLED) return { ok: false, error: "Pagamento por boleto indisponível no momento." };
  const loaded = await loadOrder(orderId);
  if (!loaded) return { ok: false, error: "Pedido não encontrado." };
  const { order, supabase } = loaded;
  const closed = closedOrderError(order);
  if (closed) return closed;
  if (order.payment_option === "pix") {
    return { ok: false, error: "Este pedido tem desconto de Pix e deve ser pago com Pix." };
  }
  if (!order.shipping_address.document) {
    return { ok: false, error: "CPF não informado. Refaça o pedido para gerar o boleto." };
  }

  const existing = await currentPayment(order);
  if (existing?.payment_type_id === "ticket" && existing.status === "pending") {
    return { ok: true, status: "pending", boleto: boletoFrom(existing) };
  }

  const addr = order.shipping_address;
  try {
    const payment = await getPaymentClient().create({
      body: {
        transaction_amount: Number(order.total),
        payment_method_id: "bolbradesco",
        description: description(order),
        external_reference: order.id,
        notification_url: notificationUrl(),
        payer: {
          ...payerBase(order),
          address: {
            zip_code: addr.cep.replace(/\D/g, ""),
            street_name: addr.street,
            street_number: addr.number,
            neighborhood: addr.neighborhood,
            city: addr.city,
            federal_unit: addr.state,
          },
        },
        additional_info: additionalInfo(order),
      },
      requestOptions: { idempotencyKey: randomUUID() },
    });
    await rememberPayment(supabase, order.id, payment);
    return { ok: true, status: "pending", boleto: boletoFrom(payment) };
  } catch (err) {
    console.error("Falha ao gerar boleto no Mercado Pago", err);
    return { ok: false, error: mpErrorMessage(err, "Não foi possível gerar o boleto. Tente novamente.") };
  }
}

// ---------------------------------------------------------------- Status

/**
 * Consulta o pagamento atual do pedido direto no MP e atualiza o pedido.
 * A tela do Pix chama isto a cada poucos segundos: confirma a compra mesmo
 * que o webhook atrase ou não chegue.
 */
export async function refreshOrderPayment(
  orderId: string
): Promise<{ status: "approved" | "pending" | "cancelled" | "rejected" | "unknown" }> {
  const loaded = await loadOrder(orderId);
  if (!loaded) return { status: "unknown" };
  const { order, supabase } = loaded;
  if (order.payment_status === "approved") return { status: "approved" };
  if (order.status === "cancelado") return { status: "cancelled" };

  const payment = await currentPayment(order);
  if (!payment) return { status: "pending" };
  try {
    await applyPaymentToOrder(supabase, payment);
  } catch (err) {
    console.error("Falha ao atualizar pedido com o pagamento", err);
  }
  if (payment.status === "approved") return { status: "approved" };
  if (payment.status === "cancelled") return { status: "cancelled" };
  if (payment.status === "rejected") return { status: "rejected" };
  return { status: "pending" };
}
