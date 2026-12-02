"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Pencil, Undo2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EntryFormDialog } from "@/components/admin/finance/entry-form-dialog";
import {
  cancelEntry,
  markEntryOpen,
  markEntryPaid,
} from "@/app/admin/(dashboard)/financeiro/actions";
import { todaySP, toDateSP } from "@/lib/finance-dates";
import { formatBRL, formatISODate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { EntryRow } from "@/lib/data/finance";
import type { FinancialCategory, FinancialKind } from "@/lib/database.types";

function PayDialog({
  entry,
  kind,
  onClose,
}: {
  entry: EntryRow;
  kind: FinancialKind;
  onClose: () => void;
}) {
  const router = useRouter();
  const [date, setDate] = useState(todaySP());
  const [saving, setSaving] = useState(false);
  const verb = kind === "pagar" ? "pagamento" : "recebimento";

  async function confirm() {
    setSaving(true);
    const result = await markEntryPaid(entry.id, date);
    setSaving(false);
    if (!result.ok) {
      toast.error(result.error ?? "Não foi possível registrar.");
      return;
    }
    toast.success(kind === "pagar" ? "Conta marcada como paga." : "Conta marcada como recebida.");
    onClose();
    router.refresh();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">Registrar {verb}</DialogTitle>
          <DialogDescription>
            {entry.description} — {formatBRL(Number(entry.amount))}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="pay-date">Data do {verb}</Label>
          <Input id="pay-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={confirm} disabled={saving || !date}>
            {saving ? "Salvando..." : "Confirmar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EntriesTable({
  rows,
  kind,
  categories,
}: {
  rows: EntryRow[];
  kind: FinancialKind;
  categories: FinancialCategory[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<EntryRow | null>(null);
  const [paying, setPaying] = useState<EntryRow | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const today = todaySP();

  async function run(id: string, action: () => Promise<{ ok: boolean; error?: string }>, success: string) {
    setBusy(id);
    const result = await action();
    setBusy(null);
    if (!result.ok) {
      toast.error(result.error ?? "Não foi possível concluir.");
      return;
    }
    toast.success(success);
    router.refresh();
  }

  const listed = rows.filter((r) => r.status !== "cancelled");
  const total = listed.reduce((s, r) => s + Number(r.amount), 0);

  return (
    <>
      <div className="overflow-x-auto rounded-lg border border-border bg-background">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="p-4">Vencimento</th>
              <th className="p-4">Descrição</th>
              <th className="p-4">Categoria</th>
              <th className="p-4 text-right">Valor</th>
              <th className="p-4">Situação</th>
              <th className="p-4"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => {
              const overdue = e.status === "open" && e.due_date < today;
              const canEdit = e.status !== "cancelled";
              const canCancel = e.status === "open" && e.origin === "manual";

              return (
                <tr key={e.id} className="border-b border-border/60 last:border-0">
                  <td className={cn("p-4 whitespace-nowrap", overdue && "font-medium text-destructive")}>
                    {formatISODate(e.due_date)}
                  </td>
                  <td className="p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{e.description}</span>
                      {e.installment_total && (
                        <Badge variant="outline">
                          {e.installment_number}/{e.installment_total}
                        </Badge>
                      )}
                      {e.origin !== "manual" && <Badge variant="secondary">automático</Badge>}
                    </div>
                    {e.counterparty && (
                      <p className="text-xs text-muted-foreground">{e.counterparty}</p>
                    )}
                  </td>
                  <td className="p-4 text-muted-foreground">{e.category?.name ?? "—"}</td>
                  <td className="p-4 text-right font-medium whitespace-nowrap">
                    {formatBRL(Number(e.amount))}
                  </td>
                  <td className="p-4">
                    {e.status === "paid" && e.paid_at ? (
                      <Badge>
                        {kind === "pagar" ? "Paga" : "Recebida"} em{" "}
                        {formatISODate(toDateSP(e.paid_at))}
                      </Badge>
                    ) : e.status === "cancelled" ? (
                      <Badge variant="secondary">Cancelada</Badge>
                    ) : overdue ? (
                      <Badge variant="destructive">Vencida</Badge>
                    ) : (
                      <Badge variant="secondary">Em aberto</Badge>
                    )}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center justify-end gap-1">
                      {e.status === "open" && (
                        <Button size="sm" variant="secondary" disabled={busy === e.id} onClick={() => setPaying(e)}>
                          <Check className="size-3.5" />
                          {kind === "pagar" ? "Pagar" : "Receber"}
                        </Button>
                      )}
                      {e.status === "paid" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy === e.id}
                          onClick={() => run(e.id, () => markEntryOpen(e.id), "Pagamento desfeito.")}
                        >
                          <Undo2 className="size-3.5" /> Desfazer
                        </Button>
                      )}
                      {canEdit && (
                        <Button size="icon-sm" variant="ghost" aria-label="Editar" onClick={() => setEditing(e)}>
                          <Pencil className="size-3.5" />
                        </Button>
                      )}
                      {canCancel && (
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Cancelar lançamento"
                          disabled={busy === e.id}
                          onClick={() => {
                            if (confirm("Cancelar este lançamento?")) {
                              run(e.id, () => cancelEntry(e.id), "Lançamento cancelado.");
                            }
                          }}
                        >
                          <XCircle className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="p-8 text-center text-sm text-muted-foreground">
                  Nenhum lançamento encontrado.
                </td>
              </tr>
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="border-t border-border bg-muted/30">
                <td colSpan={3} className="p-4 text-xs text-muted-foreground">
                  {listed.length} lançamento(s) listado(s)
                </td>
                <td className="p-4 text-right font-medium">{formatBRL(total)}</td>
                <td colSpan={2}></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {editing && (
        <EntryFormDialog
          open
          onOpenChange={(o) => !o && setEditing(null)}
          kind={kind}
          categories={categories}
          entry={editing}
        />
      )}
      {paying && <PayDialog entry={paying} kind={kind} onClose={() => setPaying(null)} />}
    </>
  );
}
