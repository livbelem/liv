"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getPreferenceClient } from "@/lib/mercadopago";
import { checkoutSchema, type CheckoutInput } from "@/lib/validations/checkout";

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

export async function createCheckoutPreference(
  customer: CheckoutInput,
  cartItems: CheckoutItemInput[]
): Promise<CheckoutResult> {
  const parsed = checkoutSchema.safeParse(customer);
  if (!parsed.success) {
    return { ok: false, error: "Dados de entrega inválidos." };
  }
  if (cartItems.length === 0) {
    return { ok: false, error: "Sua sacola está vazia." };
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
    return { ok: false, error: "Não foi possível validar os itens da sacola." };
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
      return { ok: false, error: "Um dos produtos não está mais disponível." };
    }
    if (variant.stock_quantity < cartItem.quantity) {
      return {
        ok: false,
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

  const subtotal = orderItems.reduce(
    (sum, i) => sum + i.unit_price * i.quantity,
    0
  );
  const shippingCost = subtotal >= 299 ? 0 : 24.9;
  const total = subtotal + shippingCost;

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .insert({
      customer_name: parsed.data.customerName,
      email: parsed.data.email,
      phone: parsed.data.phone,
      shipping_address: parsed.data.address,
      subtotal,
      shipping_cost: shippingCost,
      total,
    })
    .select()
    .single();

  if (orderError || !order) {
    return { ok: false, error: "Não foi possível criar o pedido." };
  }

  const { error: itemsError } = await supabase
    .from("order_items")
    .insert(orderItems.map((i) => ({ ...i, order_id: order.id })));

  if (itemsError) {
    return { ok: false, error: "Não foi possível registrar os itens do pedido." };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  try {
    const preference = await getPreferenceClient().create({
      body: {
        items: orderItems.map((i) => ({
          id: i.variant_id,
          title: `${i.product_name} — ${i.size}/${i.color_name}`,
          quantity: i.quantity,
          unit_price: i.unit_price,
          currency_id: "BRL",
        })),
        ...(shippingCost > 0 && {
          shipments: { cost: shippingCost, mode: "not_specified" },
        }),
        payer: { name: parsed.data.customerName, email: parsed.data.email },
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
    return {
      ok: false,
      error: "Não foi possível iniciar o pagamento. Tente novamente.",
    };
  }
}
