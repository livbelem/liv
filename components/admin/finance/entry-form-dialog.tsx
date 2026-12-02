"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createEntry, updateEntry } from "@/app/admin/(dashboard)/financeiro/actions";
import { todaySP } from "@/lib/finance-dates";
import { formatBRL } from "@/lib/format";
import type { EntryRow } from "@/lib/data/finance";
import type { FinancialCategory, FinancialKind } from "@/lib/database.types";

const COPY = {
  pagar: {
    title: "Nova conta a pagar",
    editTitle: "Editar conta a pagar",
    counterparty: "Fornecedor / pago a",
    paid: "Já está paga",
    placeholder: "Aluguel da loja",
  },
  receber: {
    title: "Nova conta a receber",
    editTitle: "Editar conta a receber",
    counterparty: "Cliente / recebido de",
    paid: "Já foi recebida",
    placeholder: "Venda no atacado",
  },
} as const;

export function EntryFormDialog({
  open,
  onOpenChange,
  kind,
  categories,
  entry,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: FinancialKind;
  categories: FinancialCategory[];
  entry?: EntryRow;
}) {
  const router = useRouter();
  const copy = COPY[kind];
  const isEdit = Boolean(entry);
  const locked = isEdit && entry?.origin !== "manual";

  const [description, setDescription] = useState(entry?.description ?? "");
  const [amount, setAmount] = useState(entry ? String(entry.amount) : "");
  const [dueDate, setDueDate] = useState(entry?.due_date ?? todaySP());
  const [categoryId, setCategoryId] = useState<string | undefined>(
    entry?.category_id ?? undefined
  );
  const [counterparty, setCounterparty] = useState(entry?.counterparty ?? "");
  const [notes, setNotes] = useState(entry?.notes ?? "");
  const [installments, setInstallments] = useState("1");
  const [paid, setPaid] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parts = Math.max(1, Math.min(60, Number(installments) || 1));
  const total = Number(amount) || 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!description.trim()) return setError("Informe uma descrição.");
    if (!(total > 0)) return setError("Informe um valor maior que zero.");
    if (!dueDate) return setError("Informe o vencimento.");

    setSubmitting(true);
    const result = entry
      ? await updateEntry(entry.id, {
          description,
          categoryId: categoryId ?? null,
          amount: locked ? undefined : total,
          dueDate,
          counterparty,
          notes,
        })
      : await createEntry({
          kind,
          description,
          categoryId: categoryId ?? null,
          amount: total,
          dueDate,
          counterparty,
          notes,
          installments: parts,
          paid: parts === 1 && paid,
        });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? "Não foi possível salvar.");
      return;
    }

    toast.success(isEdit ? "Lançamento atualizado." : "Lançamento criado.");
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">
            {isEdit ? copy.editTitle : copy.title}
          </DialogTitle>
          <DialogDescription>
            {locked
              ? "Lançamento automático: só o vencimento e as observações podem ser alterados."
              : "Preencha os dados do lançamento."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="fe-description">Descrição</Label>
            <Input
              id="fe-description"
              value={description}
              disabled={locked}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={copy.placeholder}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="fe-amount">
                {parts > 1 ? "Valor total (R$)" : "Valor (R$)"}
              </Label>
              <Input
                id="fe-amount"
                type="number"
                step="0.01"
                min="0"
                disabled={locked}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fe-due">{parts > 1 ? "1º vencimento" : "Vencimento"}</Label>
              <Input
                id="fe-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Categoria</Label>
              <Select value={categoryId} onValueChange={setCategoryId} disabled={locked}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fe-counterparty">{copy.counterparty}</Label>
              <Input
                id="fe-counterparty"
                value={counterparty}
                disabled={locked}
                onChange={(e) => setCounterparty(e.target.value)}
              />
            </div>
          </div>

          {!isEdit && (
            <div className="grid grid-cols-2 items-end gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="fe-installments">Parcelas</Label>
                <Input
                  id="fe-installments"
                  type="number"
                  min="1"
                  max="60"
                  value={installments}
                  onChange={(e) => setInstallments(e.target.value)}
                />
              </div>
              {parts > 1 ? (
                <p className="pb-2 text-xs text-muted-foreground">
                  {parts}x de ~{formatBRL(total / parts)}, uma por mês.
                </p>
              ) : (
                <label className="flex items-center gap-2 pb-2 text-sm">
                  <input
                    type="checkbox"
                    checked={paid}
                    onChange={(e) => setPaid(e.target.checked)}
                    className="size-4 rounded border-input"
                  />
                  {copy.paid}
                </label>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="fe-notes">Observações</Label>
            <Textarea
              id="fe-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function NewEntryButton({
  kind,
  categories,
}: {
  kind: FinancialKind;
  categories: FinancialCategory[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="size-4" /> Novo lançamento
      </Button>
      {open && (
        <EntryFormDialog
          open={open}
          onOpenChange={setOpen}
          kind={kind}
          categories={categories}
        />
      )}
    </>
  );
}
