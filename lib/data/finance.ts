import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import type {
  FinancialCategory,
  FinancialEntry,
  FinancialKind,
} from "@/lib/database.types";
import {
  addDays,
  addMonths,
  daysBetween,
  previousRange,
  rangeBounds,
  startOfMonth,
  endOfMonth,
  toDateSP,
  todaySP,
} from "@/lib/finance-dates";

export interface EntryRow extends FinancialEntry {
  category: { name: string } | null;
}

export type EntryStatusFilter = "all" | "open" | "overdue" | "paid" | "cancelled";

export interface EntryFilters {
  kind: FinancialKind;
  status?: EntryStatusFilter;
  from?: string;
  to?: string;
  q?: string;
}

const ENTRY_SELECT = "*, category:financial_categories(name)";

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

export async function settleDueEntries() {
  if (!isSupabaseConfigured()) return;
  const supabase = await createClient();
  await supabase.rpc("fn_settle_due_entries");
}

export async function getFinancialCategories(): Promise<FinancialCategory[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("financial_categories")
    .select("*")
    .order("name");
  if (error) throw error;
  return data ?? [];
}

export async function getEntries(filters: EntryFilters): Promise<EntryRow[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const today = todaySP();
  const status = filters.status ?? "all";

  let query = supabase
    .from("financial_entries")
    .select(ENTRY_SELECT)
    .eq("kind", filters.kind);

  if (status === "open") query = query.eq("status", "open");
  else if (status === "overdue") query = query.eq("status", "open").lt("due_date", today);
  else if (status === "paid") query = query.eq("status", "paid");
  else if (status === "cancelled") query = query.eq("status", "cancelled");
  else query = query.neq("status", "cancelled");

  if (filters.from) query = query.gte("due_date", filters.from);
  if (filters.to) query = query.lte("due_date", filters.to);

  const { data, error } = await query
    .order("due_date", { ascending: status === "paid" || status === "cancelled" ? false : true })
    .limit(500)
    .returns<EntryRow[]>();

  if (error) throw error;

  const term = filters.q?.trim().toLowerCase();
  if (!term) return data ?? [];
  return (data ?? []).filter(
    (e) =>
      e.description.toLowerCase().includes(term) ||
      (e.counterparty ?? "").toLowerCase().includes(term)
  );
}

export interface FinanceSummary {
  receivableOpen: number;
  payableOpen: number;
  receivableOverdue: number;
  payableOverdue: number;
  next30Net: number;
  cashMonthIn: number;
  cashMonthOut: number;
  upcoming: EntryRow[];
}

export async function getFinanceSummary(): Promise<FinanceSummary> {
  const empty: FinanceSummary = {
    receivableOpen: 0,
    payableOpen: 0,
    receivableOverdue: 0,
    payableOverdue: 0,
    next30Net: 0,
    cashMonthIn: 0,
    cashMonthOut: 0,
    upcoming: [],
  };
  if (!isSupabaseConfigured()) return empty;

  const supabase = await createClient();
  const today = todaySP();
  const in30 = addDays(today, 30);
  const { start, end } = rangeBounds(startOfMonth(today), endOfMonth(today));

  const [{ data: open, error: openError }, { data: paid, error: paidError }] =
    await Promise.all([
      supabase
        .from("financial_entries")
        .select(ENTRY_SELECT)
        .eq("status", "open")
        .order("due_date", { ascending: true })
        .returns<EntryRow[]>(),
      supabase
        .from("financial_entries")
        .select("kind, amount")
        .eq("status", "paid")
        .gte("paid_at", start)
        .lte("paid_at", end)
        .returns<{ kind: FinancialKind; amount: number }[]>(),
    ]);

  if (openError) throw openError;
  if (paidError) throw paidError;

  const summary = { ...empty };
  for (const e of open ?? []) {
    const amount = Number(e.amount);
    const sign = e.kind === "receber" ? 1 : -1;
    if (e.kind === "receber") summary.receivableOpen += amount;
    else summary.payableOpen += amount;
    if (e.due_date < today) {
      if (e.kind === "receber") summary.receivableOverdue += amount;
      else summary.payableOverdue += amount;
    }
    if (e.due_date <= in30) summary.next30Net += sign * amount;
  }
  for (const p of paid ?? []) {
    if (p.kind === "receber") summary.cashMonthIn += Number(p.amount);
    else summary.cashMonthOut += Number(p.amount);
  }

  summary.receivableOpen = round2(summary.receivableOpen);
  summary.payableOpen = round2(summary.payableOpen);
  summary.receivableOverdue = round2(summary.receivableOverdue);
  summary.payableOverdue = round2(summary.payableOverdue);
  summary.next30Net = round2(summary.next30Net);
  summary.cashMonthIn = round2(summary.cashMonthIn);
  summary.cashMonthOut = round2(summary.cashMonthOut);
  summary.upcoming = (open ?? []).slice(0, 8);
  return summary;
}

// ---------- Resultado (DRE em regime de caixa) ----------

interface PaidRow {
  kind: FinancialKind;
  amount: number;
  paid_at: string;
  origin: string;
  category: { name: string } | null;
}

export interface SeriesPoint {
  key: string;
  income: number;
  expense: number;
}

export interface StatementTotals {
  revenueByCategory: { name: string; amount: number }[];
  grossRevenue: number;
  mpFees: number;
  netRevenue: number;
  purchases: number;
  grossProfit: number;
  expensesByCategory: { name: string; amount: number }[];
  operatingExpenses: number;
  result: number;
  margin: number | null;
  plannedReceivable: number;
  plannedPayable: number;
  series: SeriesPoint[];
  granularity: "day" | "month";
}

const PURCHASE_CATEGORY = "Compras de mercadoria";

function groupSum(rows: PaidRow[]) {
  const map = new Map<string, number>();
  for (const r of rows) {
    const name = r.category?.name ?? "Sem categoria";
    map.set(name, (map.get(name) ?? 0) + Number(r.amount));
  }
  return Array.from(map.entries())
    .map(([name, amount]) => ({ name, amount: round2(amount) }))
    .sort((a, b) => b.amount - a.amount);
}

function buildSeries(rows: PaidRow[], from: string, to: string) {
  const granularity: "day" | "month" = daysBetween(from, to) <= 62 ? "day" : "month";
  const buckets = new Map<string, SeriesPoint>();

  if (granularity === "day") {
    for (let d = from; d <= to; d = addDays(d, 1)) {
      buckets.set(d, { key: d, income: 0, expense: 0 });
    }
  } else {
    for (let m = startOfMonth(from); m <= to; m = addMonths(m, 1)) {
      const key = m.slice(0, 7);
      buckets.set(key, { key, income: 0, expense: 0 });
    }
  }

  for (const r of rows) {
    const date = toDateSP(r.paid_at);
    const key = granularity === "day" ? date : date.slice(0, 7);
    const point = buckets.get(key);
    if (!point) continue;
    if (r.kind === "receber") point.income += Number(r.amount);
    else point.expense += Number(r.amount);
  }

  return {
    granularity,
    series: Array.from(buckets.values()).map((p) => ({
      ...p,
      income: round2(p.income),
      expense: round2(p.expense),
    })),
  };
}

function buildTotals(
  rows: PaidRow[],
  from: string,
  to: string,
  planned: { receivable: number; payable: number }
): StatementTotals {
  const revenueRows = rows.filter((r) => r.kind === "receber");
  const costRows = rows.filter((r) => r.kind === "pagar");

  const feeRows = costRows.filter((r) => r.origin === "mp_fee");
  const purchaseRows = costRows.filter(
    (r) => r.origin !== "mp_fee" && (r.origin === "purchase" || r.category?.name === PURCHASE_CATEGORY)
  );
  const operatingRows = costRows.filter(
    (r) => !feeRows.includes(r) && !purchaseRows.includes(r)
  );

  const sum = (list: PaidRow[]) => round2(list.reduce((s, r) => s + Number(r.amount), 0));

  const grossRevenue = sum(revenueRows);
  const mpFees = sum(feeRows);
  const netRevenue = round2(grossRevenue - mpFees);
  const purchases = sum(purchaseRows);
  const grossProfit = round2(netRevenue - purchases);
  const operatingExpenses = sum(operatingRows);
  const result = round2(grossProfit - operatingExpenses);

  const { series, granularity } = buildSeries(rows, from, to);

  return {
    revenueByCategory: groupSum(revenueRows),
    grossRevenue,
    mpFees,
    netRevenue,
    purchases,
    grossProfit,
    expensesByCategory: groupSum(operatingRows),
    operatingExpenses,
    result,
    margin: grossRevenue > 0 ? round2((result / grossRevenue) * 100) : null,
    plannedReceivable: round2(planned.receivable),
    plannedPayable: round2(planned.payable),
    series,
    granularity,
  };
}

async function loadPaidRows(from: string, to: string): Promise<PaidRow[]> {
  const supabase = await createClient();
  const { start, end } = rangeBounds(from, to);
  const { data, error } = await supabase
    .from("financial_entries")
    .select("kind, amount, paid_at, origin, category:financial_categories(name)")
    .eq("status", "paid")
    .gte("paid_at", start)
    .lte("paid_at", end)
    .limit(5000)
    .returns<PaidRow[]>();
  if (error) throw error;
  return data ?? [];
}

async function loadPlanned(from: string, to: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("financial_entries")
    .select("kind, amount")
    .eq("status", "open")
    .gte("due_date", from)
    .lte("due_date", to)
    .returns<{ kind: FinancialKind; amount: number }[]>();
  if (error) throw error;

  let receivable = 0;
  let payable = 0;
  for (const e of data ?? []) {
    if (e.kind === "receber") receivable += Number(e.amount);
    else payable += Number(e.amount);
  }
  return { receivable, payable };
}

export interface IncomeStatement {
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  current: StatementTotals;
  previous: StatementTotals;
}

export async function getIncomeStatement(
  from: string,
  to: string
): Promise<IncomeStatement | null> {
  if (!isSupabaseConfigured()) return null;

  const prev = previousRange(from, to);
  const [currentRows, previousRows, planned] = await Promise.all([
    loadPaidRows(from, to),
    loadPaidRows(prev.from, prev.to),
    loadPlanned(from, to),
  ]);

  return {
    from,
    to,
    previousFrom: prev.from,
    previousTo: prev.to,
    current: buildTotals(currentRows, from, to, planned),
    previous: buildTotals(previousRows, prev.from, prev.to, { receivable: 0, payable: 0 }),
  };
}
