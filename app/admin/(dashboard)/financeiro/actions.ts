"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  entrySchema,
  entryUpdateSchema,
  type EntryInput,
  type EntryUpdateInput,
} from "@/lib/validations/finance";
import { addMonths } from "@/lib/finance-dates";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

function refresh() {
  revalidatePath("/admin/financeiro", "layout");
}

function noonBrasilia(isoDate: string) {
  return `${isoDate}T12:00:00-03:00`;
}

function splitAmount(total: number, parts: number): number[] {
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / parts);
  const amounts = Array<number>(parts).fill(base);
  amounts[parts - 1] += cents - base * parts;
  return amounts.map((c) => c / 100);
}

export async function createEntry(input: EntryInput): Promise<ActionResult> {
  const parsed = entrySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const amounts = splitAmount(data.amount, data.installments);
  const groupId = data.installments > 1 ? randomUUID() : null;

  const rows = amounts.map((amount, i) => {
    const paidNow = data.paid && i === 0;
    return {
      kind: data.kind,
      description: data.description.trim(),
      category_id: data.categoryId || null,
      amount,
      due_date: addMonths(data.dueDate, i),
      status: paidNow ? ("paid" as const) : ("open" as const),
      paid_at: paidNow ? new Date().toISOString() : null,
      origin: "manual" as const,
      counterparty: data.counterparty?.trim() || null,
      notes: data.notes?.trim() || null,
      installment_group_id: groupId,
      installment_number: groupId ? i + 1 : null,
      installment_total: groupId ? data.installments : null,
      created_by: user?.id ?? null,
    };
  });

  const { error } = await supabase.from("financial_entries").insert(rows);
  if (error) return { ok: false, error: error.message };

  refresh();
  return { ok: true };
}

export async function updateEntry(
  id: string,
  input: EntryUpdateInput
): Promise<ActionResult> {
  const parsed = entryUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const supabase = await createClient();
  const { data: current, error: fetchError } = await supabase
    .from("financial_entries")
    .select("origin, status")
    .eq("id", id)
    .single();
  if (fetchError || !current) return { ok: false, error: "Lançamento não encontrado." };
  if (current.status === "cancelled") {
    return { ok: false, error: "Lançamento cancelado não pode ser editado." };
  }

  const isManual = current.origin === "manual";
  const d = parsed.data;

  const { error } = await supabase
    .from("financial_entries")
    .update({
      due_date: d.dueDate,
      notes: d.notes?.trim() || null,
      ...(isManual && {
        description: d.description.trim(),
        category_id: d.categoryId || null,
        counterparty: d.counterparty?.trim() || null,
        ...(d.amount !== undefined && { amount: d.amount }),
      }),
    })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };

  refresh();
  return { ok: true };
}

export async function markEntryPaid(
  id: string,
  paidDate: string
): Promise<ActionResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paidDate)) {
    return { ok: false, error: "Informe uma data válida." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("financial_entries")
    .update({ status: "paid", paid_at: noonBrasilia(paidDate) })
    .eq("id", id)
    .eq("status", "open");
  if (error) return { ok: false, error: error.message };

  refresh();
  return { ok: true };
}

export async function markEntryOpen(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("financial_entries")
    .update({ status: "open", paid_at: null })
    .eq("id", id)
    .eq("status", "paid");
  if (error) return { ok: false, error: error.message };

  refresh();
  return { ok: true };
}

export async function cancelEntry(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: current } = await supabase
    .from("financial_entries")
    .select("origin, status")
    .eq("id", id)
    .single();

  if (!current) return { ok: false, error: "Lançamento não encontrado." };
  if (current.origin !== "manual") {
    return { ok: false, error: "Lançamentos automáticos não podem ser cancelados aqui." };
  }
  if (current.status !== "open") {
    return { ok: false, error: "Desfaça o pagamento antes de cancelar." };
  }

  const { error } = await supabase
    .from("financial_entries")
    .update({ status: "cancelled" })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };

  refresh();
  return { ok: true };
}
