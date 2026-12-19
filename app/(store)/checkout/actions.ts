"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getPreferenceClient, isPixEnabled } from "@/lib/mercadopago";
import { checkoutSchema, type CheckoutInput } from "@/lib/validations/checkout";
import { getStoreSettings } from "@/lib/data/store-settings";
import { orderTotals, pixUnitPrice } from "@/lib/store-settings";

interface CheckoutItemInput {
  variantId: string;
  quantity: number;
}

interface VariantWithProductRow {
  id: string;
  size: string;
  color_name: string;
  stock_quantity: number;
  price_override: number | null;
  product: { name: string; base_price: number; status: string } | null;
}

export interface CheckoutResult {
  ok: boolean;
  url?: string;
  error?: string;
}

type PreparedOrder = Awaited<ReturnType<typeof insertOrder>>;

/**
 * Valida a sacola no banco (preço, estoque, produto ativo), calcula os totais
 * com as condições de Painel → Pagamentos e grava o pedido "aguardando pagamento".
 */
async function insertOrder(customer: CheckoutInput, cartItems: CheckoutItemInput[]) {
  const parsed = checkoutSchema.safeParse(customer);
  if (!parsed.success) {
    return { ok: false as const, error: "Dados de entrega inválidos." };
  }
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    return { ok: false as const, error: "Sua sacola está vazia." };
  }

  // a sacola vem do navegador: nunca confiar na quantidade enviada
  const quantities = new Map<string, number>();
  for (const item of cartItems) {
    const qty = Number(item?.quantity);
    if (typeof item?.variantId !== "string" || !Number.isInteger(qty) || qty < 1 || qty > 99) {
      return { ok: false as const, error: "Quantidade inválida na sacola. Atualize a página e tente de novo." };
    }
    // mesma variação repetida soma, para checar o estoque do total
    quantities.set(item.variantId, (quantities.get(item.variantId) ?? 0) + qty);
  }
  cartItems = Array.from(quantities, ([variantId, quantity]) => ({ variantId, quantity }));

  if (!process.env.MERCADOPAGO_ACCESS_TOKEN) {
    console.error("Checkout indisponível: MERCADOPAGO_ACCESS_TOKEN não configurado.");
    return {
      ok: false as const,
      error: "Pagamento temporariamente indisponível. Tente novamente mais tarde.",
    };
  }

  const supabase = createAdminClient();

  const { data: variants, error: variantsError } = await supabase
    .from("product_variants")
    .select("id, size, color_name, stock_quantity, price_override, product:products(name, base_price, status)")
    .in(
      "id",
      cartItems.map((i) => i.variantId)
    )
    .returns<VariantWithProductRow[]>();

  if (variantsError || !variants) {
    return { ok: false as const, error: "Não foi possível validar os itens da sacola." };
  }

  const orderItems: {
    variant_id: string;
    product_name: string;
    size: string;
    color_name: string;
    quantity: number;
    unit_price: number;
  }[] = [];

  for (const cartItem of cartItems) {
    const variant = variants.find((v) => v.id === cartItem.variantId);
    if (!variant || !variant.product || variant.product.status !== "active") {
      return { ok: false as const, error: "Um dos produtos não está mais disponível." };
    }
    if (variant.stock_quantity < cartItem.quantity) {
      return {
        ok: false as const,
        error: `Estoque insuficiente para ${variant.product.name} (${variant.size}/${variant.color_name}).`,
      };
    }

    orderItems.push({
      variant_id: variant.id,
      product_name: variant.product.name,
      size: variant.size,
      color_name: variant.color_name,
      quantity: cartItem.quantity,
      unit_price: variant.price_override ?? variant.product.base_price,
    });
  }

  // condições de Painel → Pagamentos, lidas na hora (sem cache): o valor
  // cobrado segue sempre a regra em vigor
  const { settings, ready } = await getStoreSettings(supabase);
  if (!ready) {
    console.error("Checkout indisponível: migração 0009_payment_settings pendente.");
    return {
      ok: false as const,
      error: "Pagamento temporariamente indisponível. Tente novamente mais tarde.",
    };
  }

  const option = parsed.data.paymentOption;
  if (option === "pix" && !(await isPixEnabled())) {
    console.error("Pix indisponível: a conta do Mercado Pago não tem chave Pix cadastrada.");
    return {
      ok: false as const,
      error: "O Pix está indisponível no momento. Escolha cartão de crédito ou boleto.",
    };
  }
  const lines = orderItems.map((i) => ({ unitPrice: i.unit_price, quantity: i.quantity }));
  const { subtotal, shipping: shippingCost, discount, total, cardMaxInstallments } = orderTotals(
    lines,
    option,
    settings
  );

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .insert({
      customer_name: parsed.data.customerName,
      email: parsed.data.email,
      phone: parsed.data.phone,
      shipping_address: { ...parsed.data.address, document: parsed.data.cpf },
      subtotal,
      shipping_cost: shippingCost,
      discount,
      payment_option: option,
      total,
    })
    .select()
    .single();

  if (orderError || !order) {
    return { ok: false as const, error: "Não foi possível criar o pedido." };
  }

  const { error: itemsError } = await supabase
    .from("order_items")
    .insert(orderItems.map((i) => ({ ...i, order_id: order.id })));

  if (itemsError) {
    await supabase.from("orders").delete().eq("id", order.id);
    return { ok: false as const, error: "Não foi possível registrar os itens do pedido." };
  }

  return { ok: true as const, order, orderItems, settings, option, shippingCost, cardMaxInstallments, parsed: parsed.data, supabase };
}

/** Se o Pix está liberado na conta do Mercado Pago (o checkout desativa a opção se não). */
export async function getPixAvailability(): Promise<boolean> {
  if (!process.env.MERCADOPAGO_ACCESS_TOKEN) return false;
  return isPixEnabled();
}

export interface CreateOrderResult {
  ok: boolean;
  orderId?: string;
  error?: string;
}

/**
 * Checkout próprio (transparente): cria o pedido e devolve o id; o pagamento
 * acontece em /checkout/pagamento/[id], dentro do site.
 */
export async function createOrder(
  customer: CheckoutInput,
  cartItems: CheckoutItemInput[]
): Promise<CreateOrderResult> {
  const result = await insertOrder(customer, cartItems);
  if (!result.ok) return result;
  return { ok: true, orderId: result.order.id };
}

/** Checkout Pro (página do Mercado Pago). Mantido como alternativa; o site usa createOrder. */
export async function createCheckoutPreference(
  customer: CheckoutInput,
  cartItems: CheckoutItemInput[]
): Promise<CheckoutResult> {
  const prepared: PreparedOrder = await insertOrder(customer, cartItems);
  if (!prepared.ok) return prepared;
  const { order, orderItems, settings, option, shippingCost, cardMaxInstallments, parsed, supabase } =
    prepared;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  // Pix: preços com desconto e só Pix liberado no Mercado Pago.
  // Cartão: preço cheio, Pix fora (para ninguém pagar Pix sem o desconto) e
  // parcelas até o máximo configurado (sem juros nas faixas, conforme a conta do MP).
  const isPix = option === "pix";
  const paymentMethods = isPix
    ? {
        excluded_payment_types: [{ id: "credit_card" }, { id: "debit_card" }, { id: "ticket" }],
        installments: 1,
      }
    : {
        ...(settings.pixDiscountPercent > 0 && {
          excluded_payment_types: [{ id: "bank_transfer" }],
        }),
        installments: cardMaxInstallments,
      };

  try {
    const preference = await getPreferenceClient().create({
      body: {
        items: orderItems.map((i) => ({
          id: i.variant_id,
          title: `${i.product_name} — ${i.size}/${i.color_name}`,
          quantity: i.quantity,
          // mesmo arredondamento de pixDiscountFor: soma dos itens = subtotal - discount
          unit_price: isPix ? pixUnitPrice(i.unit_price, settings) : i.unit_price,
          currency_id: "BRL",
        })),
        payment_methods: paymentMethods,
        ...(shippingCost > 0 && {
          shipments: { cost: shippingCost, mode: "not_specified" },
        }),
        payer: { name: parsed.customerName, email: parsed.email },
        external_reference: order.id,
        notification_url: `${siteUrl}/api/webhooks/mercadopago`,
        back_urls: {
          success: `${siteUrl}/checkout/sucesso?pedido=${order.id}`,
          failure: `${siteUrl}/checkout/erro?pedido=${order.id}`,
          pending: `${siteUrl}/checkout/pendente?pedido=${order.id}`,
        },
        ...(siteUrl.startsWith("https://") && { auto_return: "approved" as const }),
      },
    });

    if (!preference.init_point) {
      throw new Error("Mercado Pago não retornou init_point.");
    }

    await supabase
      .from("orders")
      .update({ mp_preference_id: preference.id })
      .eq("id", order.id);

    return { ok: true, url: preference.init_point };
  } catch (err) {
    console.error("Falha ao criar preferência no Mercado Pago", err);
    // sem link de pagamento o pedido nunca seria pago: não deixa pendente no painel
    await supabase.from("orders").delete().eq("id", order.id);
    return {
      ok: false,
      error: "Não foi possível iniciar o pagamento. Tente novamente.",
    };
  }
}
