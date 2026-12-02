import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StatementTotals } from "@/lib/data/finance";

function pct(value: number, base: number) {
  if (!base) return "—";
  return `${((value / base) * 100).toFixed(1).replace(".", ",")}%`;
}

function delta(current: number, previous: number) {
  if (!previous) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function Delta({ current, previous, inverse }: { current: number; previous: number; inverse?: boolean }) {
  const d = delta(current, previous);
  if (d === null) return <span className="text-muted-foreground">—</span>;
  const good = inverse ? d < 0 : d > 0;
  return (
    <span className={cn(d === 0 ? "text-muted-foreground" : good ? "text-primary" : "text-destructive")}>
      {d > 0 ? "▲" : d < 0 ? "▼" : ""} {Math.abs(d).toFixed(1).replace(".", ",")}%
    </span>
  );
}

interface Line {
  label: string;
  value: number;
  previous: number;
  kind: "detail" | "line" | "subtotal" | "total";
  sign?: "minus";
  inverse?: boolean;
}

export function IncomeStatement({
  current,
  previous,
}: {
  current: StatementTotals;
  previous: StatementTotals;
}) {
  const prevExpense = (name: string) =>
    previous.expensesByCategory.find((c) => c.name === name)?.amount ?? 0;
  const prevRevenue = (name: string) =>
    previous.revenueByCategory.find((c) => c.name === name)?.amount ?? 0;

  const lines: Line[] = [
    { label: "Receita bruta (recebido)", value: current.grossRevenue, previous: previous.grossRevenue, kind: "subtotal" },
    ...current.revenueByCategory.map<Line>((c) => ({
      label: c.name,
      value: c.amount,
      previous: prevRevenue(c.name),
      kind: "detail",
    })),
    { label: "(−) Taxas do Mercado Pago", value: current.mpFees, previous: previous.mpFees, kind: "line", sign: "minus", inverse: true },
    { label: "Receita líquida", value: current.netRevenue, previous: previous.netRevenue, kind: "subtotal" },
    { label: "(−) Compras de mercadoria", value: current.purchases, previous: previous.purchases, kind: "line", sign: "minus", inverse: true },
    { label: "Resultado bruto", value: current.grossProfit, previous: previous.grossProfit, kind: "subtotal" },
    { label: "(−) Despesas operacionais", value: current.operatingExpenses, previous: previous.operatingExpenses, kind: "line", sign: "minus", inverse: true },
    ...current.expensesByCategory.map<Line>((c) => ({
      label: c.name,
      value: c.amount,
      previous: prevExpense(c.name),
      kind: "detail",
      inverse: true,
    })),
    { label: "Resultado do período", value: current.result, previous: previous.result, kind: "total" },
  ];

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-background">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th className="p-4">Demonstrativo (regime de caixa)</th>
            <th className="p-4 text-right">Valor</th>
            <th className="p-4 text-right">% da receita</th>
            <th className="p-4 text-right">Período anterior</th>
            <th className="p-4 text-right">Variação</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr
              key={`${l.label}-${i}`}
              className={cn(
                "border-b border-border/60 last:border-0",
                l.kind === "subtotal" && "bg-muted/30 font-medium",
                l.kind === "total" && "bg-muted/60 font-semibold"
              )}
            >
              <td className={cn("p-3", l.kind === "detail" && "pl-8 text-muted-foreground")}>
                {l.label}
              </td>
              <td
                className={cn(
                  "p-3 text-right whitespace-nowrap",
                  l.kind === "total" && (l.value >= 0 ? "text-primary" : "text-destructive")
                )}
              >
                {l.sign === "minus" && l.value > 0 ? "− " : ""}
                {formatBRL(l.value)}
              </td>
              <td className="p-3 text-right text-muted-foreground">
                {pct(l.value, current.grossRevenue)}
              </td>
              <td className="p-3 text-right whitespace-nowrap text-muted-foreground">
                {formatBRL(l.previous)}
              </td>
              <td className="p-3 text-right whitespace-nowrap">
                <Delta current={l.value} previous={l.previous} inverse={l.inverse} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
