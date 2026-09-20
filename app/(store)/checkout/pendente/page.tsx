import Link from "next/link";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CheckoutPendingPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-24 text-center sm:px-6">
      <Clock className="size-14 text-[color:var(--liv-tan)]" strokeWidth={1.25} />
      <h1 className="font-heading text-3xl">Pagamento em análise</h1>
      <p className="text-sm text-muted-foreground">
        Assim que o Mercado Pago confirmar o pagamento (ex: boleto ou Pix),
        avisaremos por e-mail e seu pedido entrará em preparação.
      </p>
      <Button asChild className="mt-4">
        <Link href="/produtos">Continuar comprando</Link>
      </Button>
    </div>
  );
}
