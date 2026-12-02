import Link from "next/link";
import { CalendarClock, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { KpiCard } from "@/components/admin/kpi-card";
import { Badge } from "@/components/ui/badge";
import { getFinanceSummary } from "@/lib/data/finance";
import { todaySP } from "@/lib/finance-dates";
import { formatBRL, formatISODate } from "@/lib/format";
import { cn } from "@/lib/utils";

export default async function FinanceSummaryPage() {
  const s = await getFinanceSummary();
  const today = todaySP();
  const cashMonth = s.cashMonthIn - s.cashMonthOut;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="A receber (em aberto)"
          value={formatBRL(s.receivableOpen)}
          hint={
            s.receivableOverdue > 0
              ? `${formatBRL(s.receivableOverdue)} vencido`
              : "Nada vencido"
          }
          icon={TrendingUp}
        />
        <KpiCard
          label="A pagar (em aberto)"
          value={formatBRL(s.payableOpen)}
          hint={
            s.payableOverdue > 0 ? `${formatBRL(s.payableOverdue)} vencido` : "Nada vencido"
          }
          icon={TrendingDown}
          accent={s.payableOverdue > 0}
        />
        <KpiCard
          label="Saldo previsto (30 dias)"
          value={formatBRL(s.next30Net)}
          hint="Receber − pagar, com vencimento até 30 dias"
          icon={CalendarClock}
        />
        <KpiCard
          label="Caixa do mês"
          value={formatBRL(cashMonth)}
          hint={`Entrou ${formatBRL(s.cashMonthIn)} · Saiu ${formatBRL(s.cashMonthOut)}`}
          icon={Wallet}
          accent={cashMonth < 0}
        />
      </div>

      <div className="rounded-lg border border-border bg-background">
        <div className="flex items-center justify-between border-b border-border p-5">
          <h2 className="font-heading text-lg">Próximos vencimentos</h2>
          <div className="flex gap-4 text-xs">
            <Link href="/admin/financeiro/pagar" className="text-muted-foreground hover:text-foreground">
              Ver a pagar
            </Link>
            <Link href="/admin/financeiro/receber" className="text-muted-foreground hover:text-foreground">
              Ver a receber
            </Link>
          </div>
        </div>

        {s.upcoming.length === 0 ? (
          <p className="p-5 text-sm text-muted-foreground">
            Nenhuma conta em aberto. As vendas pagas e as compras registradas aparecem aqui
            automaticamente.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {s.upcoming.map((e) => {
              const overdue = e.due_date < today;
              return (
                <div key={e.id} className="flex items-center justify-between gap-3 p-4 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{e.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {e.counterparty ?? e.category?.name ?? "—"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span
                      className={cn(
                        "text-xs",
                        overdue ? "font-medium text-destructive" : "text-muted-foreground"
                      )}
                    >
                      {overdue ? "Venceu " : "Vence "}
                      {formatISODate(e.due_date)}
                    </span>
                    <Badge variant={e.kind === "receber" ? "default" : "secondary"}>
                      {e.kind === "receber" ? "Receber" : "Pagar"}
                    </Badge>
                    <span className="w-28 text-right font-medium">
                      {formatBRL(Number(e.amount))}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
