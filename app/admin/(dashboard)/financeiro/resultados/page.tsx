import { BarChart3, Percent, TrendingDown, TrendingUp } from "lucide-react";
import { KpiCard } from "@/components/admin/kpi-card";
import { CashflowChart } from "@/components/admin/finance/cashflow-chart";
import { IncomeStatement } from "@/components/admin/finance/income-statement";
import { PeriodPicker } from "@/components/admin/finance/period-picker";
import { getIncomeStatement } from "@/lib/data/finance";
import { PERIOD_LABELS, presetRange, type PeriodPreset } from "@/lib/finance-dates";
import { formatBRL, formatISODate } from "@/lib/format";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string; de?: string; ate?: string }>;
}) {
  const params = await searchParams;

  const customValid =
    params.de && params.ate && ISO.test(params.de) && ISO.test(params.ate) && params.de <= params.ate;
  const preset: PeriodPreset =
    params.periodo && params.periodo in PERIOD_LABELS ? (params.periodo as PeriodPreset) : "mes";
  const range = customValid ? { from: params.de!, to: params.ate! } : presetRange(preset);
  const active = customValid ? "custom" : preset;

  const statement = await getIncomeStatement(range.from, range.to);
  const c = statement?.current;

  const totalExpenses = c ? c.mpFees + c.purchases + c.operatingExpenses : 0;
  const plannedResult = c ? c.plannedReceivable - c.plannedPayable : 0;

  return (
    <div className="space-y-6">
      <PeriodPicker active={active} from={range.from} to={range.to} />

      <p className="text-sm text-muted-foreground">
        {formatISODate(range.from)} a {formatISODate(range.to)}
        {statement && ` · comparado com ${formatISODate(statement.previousFrom)} a ${formatISODate(statement.previousTo)}`}
      </p>

      {!statement || !c ? (
        <p className="text-sm text-muted-foreground">Sem dados para exibir.</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Receita bruta" value={formatBRL(c.grossRevenue)} icon={TrendingUp} hint="Recebido no período" />
            <KpiCard label="Despesas totais" value={formatBRL(totalExpenses)} icon={TrendingDown} hint="Taxas + compras + operacionais" />
            <KpiCard
              label="Resultado"
              value={formatBRL(c.result)}
              icon={BarChart3}
              accent={c.result < 0}
              hint={c.result >= 0 ? "Lucro no período" : "Prejuízo no período"}
            />
            <KpiCard
              label="Margem"
              value={c.margin === null ? "—" : `${c.margin.toFixed(1).replace(".", ",")}%`}
              icon={Percent}
              hint="Resultado ÷ receita bruta"
            />
          </div>

          <div className="rounded-lg border border-border bg-background p-5">
            <h2 className="font-heading text-lg">Entradas × saídas</h2>
            <div className="mt-4">
              <CashflowChart series={c.series} granularity={c.granularity} />
            </div>
          </div>

          <IncomeStatement current={c} previous={statement.previous} />

          <div className="rounded-lg border border-border bg-background p-5">
            <h2 className="font-heading text-lg">Previsto no período</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Contas ainda em aberto com vencimento dentro do período — não entram no resultado acima.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
              <div>
                <p className="text-muted-foreground">A receber</p>
                <p className="font-heading text-xl">{formatBRL(c.plannedReceivable)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">A pagar</p>
                <p className="font-heading text-xl">{formatBRL(c.plannedPayable)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Saldo previsto</p>
                <p className="font-heading text-xl">{formatBRL(plannedResult)}</p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
