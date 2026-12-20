import Link from "next/link";
import { Plus } from "lucide-react";
import { getAdminProductsList } from "@/lib/data/products";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatBRL } from "@/lib/format";

const STATUS_LABEL: Record<string, string> = {
  active: "Ativo",
  draft: "Rascunho",
  archived: "Arquivado",
};

export default async function AdminProductsPage() {
  const products = await getAdminProductsList();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl">Produtos</h1>
          <p className="text-sm text-muted-foreground">
            Cadastre produtos com grade de tamanho e cor.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/produtos/novo">
            <Plus className="size-4" /> Novo produto
          </Link>
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-background">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="p-4">Produto</th>
              <th className="p-4">Preço</th>
              <th className="p-4">Estoque total</th>
              <th className="p-4">Status</th>
              <th className="p-4"></th>
            </tr>
          </thead>
          <tbody>
            {(products ?? []).map((p) => {
              const totalStock = p.variants.reduce((s, v) => s + v.stock_quantity, 0);
              return (
                <tr key={p.id} className="border-b border-border/60 last:border-0">
                  <td className="p-4 font-medium">{p.name}</td>
                  <td className="p-4">{formatBRL(p.base_price)}</td>
                  <td className="p-4">{totalStock} un.</td>
                  <td className="p-4">
                    <Badge variant={p.status === "active" ? "default" : "secondary"}>
                      {STATUS_LABEL[p.status] ?? p.status}
                    </Badge>
                  </td>
                  <td className="p-4 text-right">
                    <Link
                      href={`/admin/produtos/${p.id}/editar`}
                      className="text-sm font-medium text-muted-foreground hover:text-foreground"
                    >
                      Editar
                    </Link>
                  </td>
                </tr>
              );
            })}
            {(products ?? []).length === 0 && (
              <tr>
                <td colSpan={5} className="p-8 text-center text-sm text-muted-foreground">
                  Nenhum produto cadastrado ainda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
