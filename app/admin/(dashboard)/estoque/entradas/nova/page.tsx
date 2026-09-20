import { StockEntryForm } from "@/components/admin/stock-entry-form";
import { getVariantsForSelect } from "@/lib/data/stock";

export default async function NewStockEntryPage() {
  const variants = await getVariantsForSelect();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl">Nova movimentação de estoque</h1>
        <p className="text-sm text-muted-foreground">
          Entradas, saídas manuais e ajustes de inventário.
        </p>
      </div>
      <StockEntryForm variants={variants ?? []} />
    </div>
  );
}
