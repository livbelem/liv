import Link from "next/link";
import { XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CheckoutErrorPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-24 text-center sm:px-6">
      <XCircle className="size-14 text-destructive" strokeWidth={1.25} />
      <h1 className="font-heading text-3xl">Pagamento não aprovado</h1>
      <p className="text-sm text-muted-foreground">
        Algo deu errado com o seu pagamento. Nenhum valor foi cobrado — você
        pode tentar novamente.
      </p>
      <div className="mt-4 flex gap-3">
        <Button variant="outline" asChild>
          <Link href="/carrinho">Voltar à sacola</Link>
        </Button>
        <Button asChild>
          <Link href="/checkout">Tentar novamente</Link>
        </Button>
      </div>
    </div>
  );
}
