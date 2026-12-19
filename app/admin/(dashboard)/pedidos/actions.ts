"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireActiveAdmin } from "@/lib/auth/require-admin";
import { revalidateStore } from "@/lib/revalidate-store";
import { round2 } from "@/lib/store-settings";
import { manualOrderSchema, type ManualOrderInput } from "@/lib/validations/manual-order";
import type { ManualPaymentMethod } from "@/lib/order-board";
import type { OrderStatus } from "@/lib/database.types";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

const ALLOWED_STATUSES: OrderStatus[] = [
  "aguardando_pagamento",
  "pago",
  "em_preparacao",
  "enviado",
  "entregue",
  "cancelado",
];

const PAID_STATUSES: OrderStatus[] = ["pago", "em_preparacao", "enviado", "entregue"];

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<ActionResult> {
  if (!ALLOWED_STATUSES.includes(status)) {
    return { ok: false, error: "Status inválido." };
  }

  const supabase = await createClient();

  // status coerente com o pagamento: "pago/preparação/enviado/entregue" só com
  // pagamento aprovado (que baixa o estoque e lança a venda); pedido pago não
  // volta para "aguardando pagamento"
  const { data: current } = await supabase
    .from("orders")
    .select("payment_status")
    .eq("id", orderId)
    .single();
  if (!current) return { ok: false, error: "Pedido não encontrado." };
  const isPaid = current.payment_status === "approved";
  if (PAID_STATUSES.includes(status) && !isPaid) {
    return {
      ok: false,
      error: "Pedido ainda não pago. Use \"Registrar pagamento\" para confirmar o pagamento antes.",
    };
  }
  if (status === "aguardando_pagamento" && isPaid) {
    return { ok: false, error: "Pedido já pago não volta para aguardando pagamento." };
  }

  const { error } = await supabase
    .from("orders")
    .update({ status })
    .eq("id", orderId);

  if (error) return { ok: false, error: error.message };

  revalidatePath(`/admin/pedidos/${orderId}`);
  revalidatePath("/admin/pedidos");
  revalidatePath("/admin");
  return { ok: true };
}

function revalidateOrders(orderId?: string) {
  if (orderId) revalidatePath(`/admin/pedidos/${orderId}`);
  revalidatePath("/admin/pedidos");
  revalidatePath("/admin");
  revalidatePath("/admin/financeiro", "layout");
  revalidatePath("/admin/estoque");
}

const MANUAL_METHODS: ManualPaymentMethod[] = ["pix", "dinheiro", "cartao", "link", "outro"];

/**
 * Registra o pagamento de um pedido recebido fora do site (Pix direto,
 * dinheiro, maquininha...). Usa a mesma rotina do Mercado Pago: marca como
 * pago, baixa o estoque e lança a venda no financeiro — tudo uma vez só.
 */
export async function markOrderPaidManually(
  orderId: string,
  method: ManualPaymentMethod
): Promise<ActionResult> {
  if (!(await requireActiveAdmin())) return { ok: false, error: "Sem permissão." };
  if (!MANUAL_METHODS.includes(method)) return { ok: false, error: "Forma de pagamento inválida." };

  const supabase = createAdminClient();
  const { data: order } = await supabase
    .from("orders")
    .select("id, payment_status, status")
    .eq("id", orderId)
    .single();
  if (!order) return { ok: false, error: "Pedido não encontrado." };
  if (order.payment_status === "approved") return { ok: false, error: "Este pedido já está pago." };

  const stockError = await checkStock(supabase, orderId);
  if (stockError) return { ok: false, error: stockError };

  const { error } = await supabase.rpc("fn_confirm_order_payment", {
    p_order_id: orderId,
    p_mp_payment_id: "manual",
    p_payment_method: `manual_${method}`,
    p_fee: null,
    p_net: null,
    p_release_date: null,
  });
  if (error) return { ok: false, error: "Não foi possível registrar o pagamento." };

  revalidateOrders(orderId);
  revalidateStore();
  return { ok: true };
}

/** Confere se há estoque para todos os itens do pedido antes de dar baixa. */
async function checkStock(
  supabase: ReturnType<typeof createAdminClient>,
  orderId: string
): Promise<string | null> {
  const { data: items } = await supabase
    .from("order_items")
    .select("variant_id, quantity, product_name, size, color_name")
    .eq("order_id", orderId);
  const ids = (items ?? []).map((i) => i.variant_id).filter((v): v is string => !!v);
  if (ids.length === 0) return null;
  const { data: variants } = await supabase
    .from("product_variants")
    .select("id, stock_quantity")
    .in("id", ids);
  for (const item of items ?? []) {
    if (!item.variant_id) continue;
    const v = variants?.find((x) => x.id === item.variant_id);
    if (v && v.stock_quantity < item.quantity) {
      return `Estoque insuficiente: ${item.product_name} (${item.size}/${item.color_name}) tem ${v.stock_quantity}.`;
    }
  }
  return null;
}

interface VariantRow {
  id: string;
  size: string;
  color_name: string;
  stock_quantity: number;
  product: { name: string } | null;
}

export interface ManualOrderResult extends ActionResult {
  orderId?: string;
}

/** Pedido lançado à mão no painel (venda no WhatsApp, Instagram, balcão...). */
export async function createManualOrder(input: ManualOrderInput): Promise<ManualOrderResult> {
  if (!(await requireActiveAdmin())) return { ok: false, error: "Sem permissão." };

  const parsed = manualOrderSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }
  const data = parsed.data;

  // mesma variação repetida soma
  const lines = new Map<string, { quantity: number; unitPrice: number }>();
  for (const item of data.items) {
    const prev = lines.get(item.variantId);
    lines.set(item.variantId, {
      quantity: (prev?.quantity ?? 0) + item.quantity,
      unitPrice: item.unitPrice,
    });
  }

  const supabase = createAdminClient();
  const { data: variants, error: variantsError } = await supabase
    .from("product_variants")
    .select("id, size, color_name, stock_quantity, product:products(name)")
    .in("id", Array.from(lines.keys()))
    .returns<VariantRow[]>();
  if (variantsError || !variants) return { ok: false, error: "Não foi possível ler os produtos." };

  const orderItems: {
    variant_id: string;
    product_name: string;
    size: string;
    color_name: string;
    quantity: number;
    unit_price: number;
  }[] = [];
  for (const [variantId, line] of lines) {
    const v = variants.find((x) => x.id === variantId);
    if (!v || !v.product) return { ok: false, error: "Um dos produtos não existe mais." };
    if (data.paid && v.stock_quantity < line.quantity) {
      return {
        ok: false,
        error: `Estoque insuficiente: ${v.product.name} (${v.size}/${v.color_name}) tem ${v.stock_quantity}.`,
      };
    }
    orderItems.push({
      variant_id: v.id,
      product_name: v.product.name,
      size: v.size,
      color_name: v.color_name,
      quantity: line.quantity,
      unit_price: round2(line.unitPrice),
    });
  }

  const subtotal = round2(orderItems.reduce((s, i) => s + i.unit_price * i.quantity, 0));
  const discount = round2(Math.min(data.discount, subtotal + data.shippingCost));
  const total = round2(subtotal + data.shippingCost - discount);

  const address = data.pickup
    ? {
        cep: "",
        street: "Retirada na loja",
        number: "-",
        complement: "",
        neighborhood: "",
        city: "",
        state: "",
      }
    : { ...data.address, state: data.address.state.toUpperCase() };

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .insert({
      customer_name: data.customerName,
      email: data.email,
      phone: data.phone || null,
      shipping_address: address,
      subtotal,
      shipping_cost: round2(data.shippingCost),
      discount,
      total,
      payment_method: `manual_${data.paymentMethod}`,
    })
    .select("id")
    .single();
  if (orderError || !order) return { ok: false, error: "Não foi possível criar o pedido." };

  const { error: itemsError } = await supabase
    .from("order_items")
    .insert(orderItems.map((i) => ({ ...i, order_id: order.id })));
  if (itemsError) {
    await supabase.from("orders").delete().eq("id", order.id);
    return { ok: false, error: "Não foi possível registrar os itens." };
  }

  if (data.paid) {
    const { error } = await supabase.rpc("fn_confirm_order_payment", {
      p_order_id: order.id,
      p_mp_payment_id: "manual",
      p_payment_method: `manual_${data.paymentMethod}`,
      p_fee: null,
      p_net: null,
      p_release_date: null,
    });
    if (error) {
      // nada foi baixado (a função é uma transação): desfaz o pedido
      await supabase.from("orders").delete().eq("id", order.id);
      return { ok: false, error: "Não foi possível registrar o pagamento do pedido." };
    }
    if (data.statusAfterPaid !== "pago") {
      await supabase.from("orders").update({ status: data.statusAfterPaid }).eq("id", order.id);
    }
    revalidateStore();
  }

  revalidateOrders(order.id);
  return { ok: true, orderId: order.id };
}
