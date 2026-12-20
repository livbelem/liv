import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getStockMovements, getInventoryOverview } from "@/lib/data/stock";
import { InventoryTable } from "@/components/admin/inventory-table";
import { formatDateTime } from "@/lib/format";

const TYPE_LABEL: Record<string, string> = {
  entrada: "Entrada",
  saida: "Saída",
  compra: "Compra",
  venda: "Venda",
  ajuste: "Ajuste",
  devolucao: "Devolução",
};

export default async function AdminStockPage() {
  const [movements, inventory] = await Promise.all([
    getStockMovements(80),
    getInventoryOverview(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl">Estoque</h1>
          <p className="text-sm text-muted-foreground">
            Estoque por produto, grade de tamanho e cor, e histórico de movimentações.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/estoque/entradas/nova">
            <Plus className="size-4" /> Nova movimentação
          </Link>
        </Button>
      </div>

      <Tabs defaultValue="produtos">
        <TabsList>
          <TabsTrigger value="produtos">Por produto</TabsTrigger>
          <TabsTrigger value="movimentacoes">Movimentações</TabsTrigger>
        </TabsList>

        <TabsContent value="produtos" className="mt-4">
          <InventoryTable products={inventory} />
        </TabsContent>

        <TabsContent value="movimentacoes" className="mt-4">
          <div className="overflow-x-auto rounded-lg border border-border bg-background">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="p-4">Data</th>
                  <th className="p-4">Produto</th>
                  <th className="p-4">Tipo</th>
                  <th className="p-4">Qtd.</th>
                  <th className="p-4">Observação</th>
                </tr>
              </thead>
              <tbody>
                {(movements ?? []).map((m) => (
                  <tr key={m.id} className="border-b border-border/60 last:border-0">
                    <td className="p-4 text-muted-foreground">{formatDateTime(m.created_at)}</td>
                    <td className="p-4">
                      {m.variant?.product?.name}{" "}
                      <span className="text-muted-foreground">
                        ({m.variant?.size}/{m.variant?.color_name})
                      </span>
                    </td>
                    <td className="p-4">
                      <Badge variant={m.quantity >= 0 ? "default" : "secondary"}>
                        {TYPE_LABEL[m.type] ?? m.type}
                      </Badge>
                    </td>
                    <td
                      className={`p-4 font-medium ${m.quantity >= 0 ? "text-primary" : "text-destructive"}`}
                    >
                      {m.quantity >= 0 ? "+" : ""}
                      {m.quantity}
                    </td>
                    <td className="p-4 text-muted-foreground">{m.note ?? "—"}</td>
                  </tr>
                ))}
                {(movements ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-sm text-muted-foreground">
                      Nenhuma movimentação registrada ainda.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
