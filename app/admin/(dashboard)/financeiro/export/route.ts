import { NextResponse, type NextRequest } from "next/server";
import { getEntries, getIncomeStatement, type EntryStatusFilter } from "@/lib/data/finance";
import { presetRange, toDateSP, todaySP } from "@/lib/finance-dates";
import { formatISODate } from "@/lib/format";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const VALID_STATUS = ["all", "open", "overdue", "paid", "cancelled"];

function cell(value: string | number | null | undefined) {
  const text = String(value ?? "");
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function money(value: number) {
  return value.toFixed(2).replace(".", ",");
}

function csv(rows: (string | number | null | undefined)[][]) {
  // BOM + ponto e vírgula: abre certo no Excel em português
  return "﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
}

function download(body: string, name: string) {
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}-${todaySP()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams;
  const tipo = p.get("tipo");

  if (tipo === "pagar" || tipo === "receber") {
    const status = (VALID_STATUS.includes(p.get("status") ?? "") ? p.get("status") : "all") as EntryStatusFilter;
    const de = p.get("de");
    const ate = p.get("ate");
    const rows = await getEntries({
      kind: tipo,
      status,
      from: de && ISO.test(de) ? de : undefined,
      to: ate && ISO.test(ate) ? ate : undefined,
      q: p.get("q") ?? undefined,
    });

    const today = todaySP();
    const situation = (r: (typeof rows)[number]) =>
      r.status === "paid"
        ? tipo === "pagar" ? "Paga" : "Recebida"
        : r.status === "cancelled"
          ? "Cancelada"
          : r.due_date < today
            ? "Vencida"
            : "Em aberto";

    return download(
      csv([
        ["Vencimento", "Descrição", "Categoria", tipo === "pagar" ? "Fornecedor" : "Cliente", "Valor (R$)", "Situação", "Data do pagamento", "Parcela", "Origem"],
        ...rows.map((r) => [
          formatISODate(r.due_date),
          r.description,
          r.category?.name ?? "",
          r.counterparty ?? "",
          money(Number(r.amount)),
          situation(r),
          r.paid_at ? formatISODate(toDateSP(r.paid_at)) : "",
          r.installment_total ? `${r.installment_number}/${r.installment_total}` : "",
          r.origin === "manual" ? "Manual" : "Automático",
        ]),
      ]),
      tipo === "pagar" ? "contas-a-pagar" : "contas-a-receber"
    );
  }

  if (tipo === "resultado") {
    const fallback = presetRange("mes");
    const de = p.get("de") && ISO.test(p.get("de")!) ? p.get("de")! : fallback.from;
    const ate = p.get("ate") && ISO.test(p.get("ate")!) ? p.get("ate")! : fallback.to;

    const statement = await getIncomeStatement(de, ate);
    if (!statement) return new NextResponse("Sem dados.", { status: 404 });
    const { current: c, previous: prev } = statement;

    return download(
      csv([
        ["Resultado em regime de caixa", `${formatISODate(de)} a ${formatISODate(ate)}`, `Anterior: ${formatISODate(statement.previousFrom)} a ${formatISODate(statement.previousTo)}`],
        [],
        ["Linha", "Valor (R$)", "Período anterior (R$)"],
        ["Receita bruta", money(c.grossRevenue), money(prev.grossRevenue)],
        ...c.revenueByCategory.map((x) => [`  ${x.name}`, money(x.amount), ""]),
        ["(-) Taxas do Mercado Pago", money(c.mpFees), money(prev.mpFees)],
        ["Receita líquida", money(c.netRevenue), money(prev.netRevenue)],
        ["(-) Compras de mercadoria", money(c.purchases), money(prev.purchases)],
        ["Resultado bruto", money(c.grossProfit), money(prev.grossProfit)],
        ["(-) Despesas operacionais", money(c.operatingExpenses), money(prev.operatingExpenses)],
        ...c.expensesByCategory.map((x) => [`  ${x.name}`, money(x.amount), ""]),
        ["Resultado do período", money(c.result), money(prev.result)],
        ["Margem (%)", c.margin === null ? "" : money(c.margin), prev.margin === null ? "" : money(prev.margin)],
        [],
        ["Previsto (em aberto no período)", "", ""],
        ["A receber", money(c.plannedReceivable), ""],
        ["A pagar", money(c.plannedPayable), ""],
      ]),
      "resultado"
    );
  }

  return new NextResponse("Parâmetro 'tipo' inválido.", { status: 400 });
}
