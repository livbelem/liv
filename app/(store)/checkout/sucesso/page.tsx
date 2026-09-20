import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatBRL } from "@/lib/format";

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ pedido?: string }>;
}) {
  const { pedido } = await searchParams;
  const order = pedido ? await getOrderSummary(pedido) : null;

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-24 text-center sm:px-6">
      <CheckCircle2 className="size-14 text-[color:var(--liv-brown)]" strokeWidth={1.25} />
      <h1 className="font-heading text-3xl">Pedido confirmado!</h1>
      <p className="text-sm text-muted-foreground">
        Recebemos seu pagamento e já vamos preparar tudo com carinho.
      </p>

      {order && (
        <div className="mt-4 w-full rounded-lg border border-border p-6 text-left">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Pedido</span>
            <span className="font-medium">#{order.order_number}</span>
          </div>
          <div className="mt-1 flex justify-between text-sm">
            <span className="text-muted-foreground">Total</span>
            <span className="font-medium">{formatBRL(order.total)}</span>
          </div>
          <div className="mt-1 flex justify-between text-sm">
            <span className="text-muted-foreground">E-mail</span>
            <span className="font-medium">{order.email}</span>
          </div>
        </div>
      )}

      <Button asChild className="mt-4">
        <Link href="/produtos">Continuar comprando</Link>
      </Button>
    </div>
  );
}

async function getOrderSummary(orderId: string) {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("orders")
    .select("order_number, total, email")
    .eq("id", orderId)
    .single();
  return data;
}
