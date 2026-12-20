import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getPurchases } from "@/lib/data/purchases";
import { formatBRL, formatDate } from "@/lib/format";
import { ReceivePurchaseButton } from "@/components/admin/receive-purchase-button";

const STATUS_LABEL: Record<string, string> = {
  pending: "Pendente",
  received: "Recebida",
  cancelled: "Cancelada",
};

export default async function AdminPurchasesPage() {
  const purchases = await getPurchases();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl">Compras</h1>
          <p className="text-sm text-muted-foreground">
            Compras a fornecedores. Ao receber, o estoque é atualizado automaticamente.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/compras/nova">
            <Plus className="size-4" /> Nova compra
          </Link>
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-background">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="p-4">Data</th>
              <th className="p-4">Fornecedor</th>
              <th className="p-4">Total</th>
              <th className="p-4">Status</th>
              <th className="p-4"></th>
            </tr>
          </thead>
          <tbody>
            {(purchases ?? []).map((p) => (
              <tr key={p.id} className="border-b border-border/60 last:border-0">
                <td className="p-4 text-muted-foreground">{formatDate(p.created_at)}</td>
                <td className="p-4">{p.supplier?.name ?? "—"}</td>
                <td className="p-4 font-medium">{formatBRL(p.total)}</td>
                <td className="p-4">
                  <Badge variant={p.status === "received" ? "default" : "secondary"}>
                    {STATUS_LABEL[p.status] ?? p.status}
                  </Badge>
                </td>
                <td className="p-4 text-right">
                  {p.status === "pending" && <ReceivePurchaseButton purchaseId={p.id} />}
                </td>
              </tr>
            ))}
            {(purchases ?? []).length === 0 && (
              <tr>
                <td colSpan={5} className="p-8 text-center text-sm text-muted-foreground">
                  Nenhuma compra registrada ainda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
