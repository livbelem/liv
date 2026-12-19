import { notFound, redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStoreSettings } from "@/lib/data/store-settings";
import { cardInstallmentsCap, maxInstallmentsFor } from "@/lib/store-settings";
import { PaymentStep } from "@/components/store/checkout/payment-step";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function CheckoutPaymentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const supabase = createAdminClient();
  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, order_number, customer_name, email, subtotal, shipping_cost, discount, total, payment_option, payment_status, status, shipping_address"
    )
    .eq("id", id)
    .single();

  if (!order) notFound();

  const { data: orderItems } = await supabase
    .from("order_items")
    .select("product_name, size, color_name, quantity, unit_price")
    .eq("order_id", order.id);
  if (order.payment_status === "approved") redirect(`/checkout/sucesso?pedido=${order.id}`);

  const { settings } = await getStoreSettings(supabase);

  return (
    <PaymentStep
      order={{
        id: order.id,
        number: order.order_number,
        email: order.email,
        cpf: order.shipping_address.document ?? null,
        subtotal: Number(order.subtotal),
        shipping: Number(order.shipping_cost),
        discount: Number(order.discount ?? 0),
        total: Number(order.total),
        option: order.payment_option === "pix" ? "pix" : "cartao",
        cancelled: order.status === "cancelado",
        items: (orderItems ?? []).map((i) => ({
          name: i.product_name,
          size: i.size,
          color: i.color_name,
          quantity: i.quantity,
          unitPrice: Number(i.unit_price),
        })),
      }}
      maxInstallments={cardInstallmentsCap(Number(order.subtotal), settings)}
      interestFreeInstallments={
        settings.installmentsInterestFree ? maxInstallmentsFor(Number(order.subtotal), settings) : 1
      }
      pixDiscountPercent={settings.pixDiscountPercent}
      publicKey={process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY ?? ""}
    />
  );
}
