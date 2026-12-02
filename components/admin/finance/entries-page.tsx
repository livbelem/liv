import { Suspense } from "react";
import { getEntries, getFinancialCategories, type EntryStatusFilter } from "@/lib/data/finance";
import { NewEntryButton } from "@/components/admin/finance/entry-form-dialog";
import { EntriesTable } from "@/components/admin/finance/entries-table";
import { EntriesFilters } from "@/components/admin/finance/entries-filters";
import type { FinancialKind } from "@/lib/database.types";

const VALID_STATUS = ["all", "open", "overdue", "paid", "cancelled"];

export async function EntriesPage({
  kind,
  searchParams,
}: {
  kind: FinancialKind;
  searchParams: { status?: string; de?: string; ate?: string; q?: string };
}) {
  const status = (VALID_STATUS.includes(searchParams.status ?? "")
    ? searchParams.status
    : "all") as EntryStatusFilter;

  const [rows, allCategories] = await Promise.all([
    getEntries({
      kind,
      status,
      from: searchParams.de || undefined,
      to: searchParams.ate || undefined,
      q: searchParams.q,
    }),
    getFinancialCategories(),
  ]);

  const categories = allCategories.filter(
    (c) => c.kind === (kind === "pagar" ? "despesa" : "receita")
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {kind === "pagar"
            ? "Compras de fornecedores, taxas e despesas da loja."
            : "Vendas a receber do Mercado Pago e outras receitas."}
        </p>
        <NewEntryButton kind={kind} categories={categories} />
      </div>

      <Suspense>
        <EntriesFilters kind={kind} />
      </Suspense>

      <EntriesTable rows={rows} kind={kind} categories={categories} />
    </div>
  );
}
