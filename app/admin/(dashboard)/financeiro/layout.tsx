import { FinanceTabs } from "@/components/admin/finance/finance-tabs";
import { settleDueEntries } from "@/lib/data/finance";

export default async function FinanceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await settleDueEntries();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl">Financeiro</h1>
        <p className="text-sm text-muted-foreground">
          Contas a pagar, contas a receber e resultado da loja.
        </p>
      </div>
      <FinanceTabs />
      {children}
    </div>
  );
}
