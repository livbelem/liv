"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatBRL } from "@/lib/format";
import {
  MAX_INSTALLMENTS,
  normalizeRules,
  orderTotals,
  round2,
  type StoreSettings,
} from "@/lib/store-settings";
import { saveStoreSettings } from "@/app/admin/(dashboard)/pagamentos/actions";

/** Aceita "1.234,56", "1234,56" e "1234.56". Vazio ou inválido → NaN. */
function parseNumber(text: string): number {
  const t = text.trim();
  if (!t) return NaN;
  const normalized = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  return /^-?\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : NaN;
}

function toText(value: number): string {
  return value.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

interface RuleRow {
  key: number;
  minAmount: string;
  installments: string;
}

let nextKey = 1;

export function PaymentSettingsForm({
  initial,
  disabled = false,
}: {
  initial: StoreSettings;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [freeShippingMin, setFreeShippingMin] = useState(toText(initial.freeShippingMin));
  const [shippingCost, setShippingCost] = useState(toText(initial.shippingCost));
  const [pixDiscount, setPixDiscount] = useState(toText(initial.pixDiscountPercent));
  const [interestFree, setInterestFree] = useState(initial.installmentsInterestFree);
  const [maxInstallments, setMaxInstallments] = useState(String(initial.maxInstallments));
  const [rules, setRules] = useState<RuleRow[]>(() =>
    initial.installmentRules.map((r) => ({
      key: nextKey++,
      minAmount: toText(r.minAmount),
      installments: String(r.installments),
    }))
  );

  // configuração como está na tela, para a simulação ao lado
  const draft: StoreSettings = {
    freeShippingMin: parseNumber(freeShippingMin) || 0,
    shippingCost: parseNumber(shippingCost) || 0,
    pixDiscountPercent: Math.min(50, Math.max(0, parseNumber(pixDiscount) || 0)),
    installmentsInterestFree: interestFree,
    maxInstallments: Number(maxInstallments),
    installmentRules: normalizeRules(
      rules.map((r) => ({ minAmount: parseNumber(r.minAmount), installments: Number(r.installments) }))
    ),
  };

  const examples = Array.from(
    new Set([
      ...draft.installmentRules.flatMap((r) => [round2(r.minAmount - 1), r.minAmount]),
      draft.freeShippingMin,
    ])
  )
    .filter((v) => v > 0)
    .sort((a, b) => a - b)
    .slice(0, 8);

  function updateRule(key: number, field: "minAmount" | "installments", value: string) {
    setRules((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const values = {
      freeShippingMin: parseNumber(freeShippingMin),
      shippingCost: parseNumber(shippingCost),
      pixDiscountPercent: parseNumber(pixDiscount),
      installmentsInterestFree: interestFree,
      maxInstallments: Number(maxInstallments),
      installmentRules: rules.map((r) => ({
        minAmount: parseNumber(r.minAmount),
        installments: Number(r.installments),
      })),
    };
    if ([values.freeShippingMin, values.shippingCost, values.pixDiscountPercent].some(Number.isNaN)) {
      setFormError("Preencha todos os valores com números (ex.: 150 ou 24,90).");
      return;
    }
    if (values.installmentRules.some((r) => Number.isNaN(r.minAmount) || !Number.isInteger(r.installments))) {
      setFormError("Preencha o valor mínimo e o número de parcelas de cada faixa.");
      return;
    }

    setSaving(true);
    const result = await saveStoreSettings(values);
    setSaving(false);
    if (!result.ok) {
      setFormError(result.error ?? "Não foi possível salvar.");
      return;
    }
    toast.success("Condições salvas. A loja já está usando os novos valores.");
    router.refresh();
  }

  const fieldset = "space-y-4 rounded-lg border border-border bg-background p-5";

  return (
    <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        <fieldset className={fieldset} disabled={disabled || saving}>
          <legend className="sr-only">Pix</legend>
          <h2 className="font-heading text-lg">Desconto no Pix</h2>
          <div className="max-w-xs space-y-1.5">
            <Label htmlFor="pix">Desconto (%)</Label>
            <Input id="pix" inputMode="decimal" value={pixDiscount} onChange={(e) => setPixDiscount(e.target.value)} />
            <p className="text-xs text-muted-foreground">
              Use 0 para não dar desconto. Quem escolhe Pix no checkout paga só por Pix, com o desconto.
            </p>
          </div>
        </fieldset>

        <fieldset className={fieldset} disabled={disabled || saving}>
          <legend className="sr-only">Parcelamento</legend>
          <div>
            <h2 className="font-heading text-lg">Parcelamento no cartão</h2>
            <p className="text-sm text-muted-foreground">
              O cliente pode parcelar qualquer valor até o máximo abaixo, com os juros do cartão.
              As faixas dizem a partir de quanto a loja anuncia as parcelas como sem juros. O valor
              considerado é a soma dos produtos (sem o frete), igual à página do produto.
            </p>
          </div>

          <div className="max-w-xs space-y-1.5">
            <Label htmlFor="max-inst">Parcelas máximas no cartão (qualquer valor)</Label>
            <select
              id="max-inst"
              value={maxInstallments}
              onChange={(e) => setMaxInstallments(e.target.value)}
              className="flex h-9 w-28 rounded-md border border-input bg-background px-3 text-base md:text-sm"
            >
              {Array.from({ length: MAX_INSTALLMENTS }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? "1x (à vista)" : `${n}x`}
                </option>
              ))}
            </select>
          </div>

          <p className="pt-1 text-sm font-medium">Faixas sem juros</p>
          <div className="space-y-2">
            {rules.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhuma faixa: nada anunciado como sem juros.</p>
            )}
            {rules.map((rule) => (
              <div key={rule.key} className="flex flex-wrap items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor={`min-${rule.key}`} className="text-xs">
                    A partir de (R$)
                  </Label>
                  <Input
                    id={`min-${rule.key}`}
                    inputMode="decimal"
                    className="w-32"
                    value={rule.minAmount}
                    onChange={(e) => updateRule(rule.key, "minAmount", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`inst-${rule.key}`} className="text-xs">
                    Libera até
                  </Label>
                  <select
                    id={`inst-${rule.key}`}
                    value={rule.installments}
                    onChange={(e) => updateRule(rule.key, "installments", e.target.value)}
                    className="flex h-9 w-28 rounded-md border border-input bg-background px-3 text-base md:text-sm"
                  >
                    {Array.from({ length: MAX_INSTALLMENTS - 1 }, (_, i) => i + 2).map((n) => (
                      <option key={n} value={n}>
                        {n}x
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remover faixa"
                  onClick={() => setRules((prev) => prev.filter((r) => r.key !== rule.key))}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={rules.length >= 11}
            onClick={() => {
              const last = draft.installmentRules.at(-1);
              setRules((prev) => [
                ...prev,
                {
                  key: nextKey++,
                  minAmount: last ? toText(last.minAmount + 50) : "100",
                  installments: String(Math.min(MAX_INSTALLMENTS, (last?.installments ?? 1) + 1)),
                },
              ]);
            }}
          >
            <Plus className="size-4" /> Adicionar faixa
          </Button>

          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={interestFree}
              onChange={(e) => setInterestFree(e.target.checked)}
              className="mt-0.5 size-4 rounded border-input"
            />
            <span>
              Anunciar como <strong>sem juros</strong>
              <span className="block text-xs text-muted-foreground">
                Só muda o texto da loja. Quem paga os juros é definido na sua conta do Mercado Pago
                (Seu negócio → Custos → Parcelamento sem juros): deixe igual ao que está lá.
              </span>
            </span>
          </label>
        </fieldset>

        <fieldset className={fieldset} disabled={disabled || saving}>
          <legend className="sr-only">Frete</legend>
          <h2 className="font-heading text-lg">Frete</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="free">Frete grátis a partir de (R$)</Label>
              <Input id="free" inputMode="decimal" value={freeShippingMin} onChange={(e) => setFreeShippingMin(e.target.value)} />
              <p className="text-xs text-muted-foreground">Soma dos produtos, antes do desconto do Pix.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ship">Frete abaixo disso (R$)</Label>
              <Input id="ship" inputMode="decimal" value={shippingCost} onChange={(e) => setShippingCost(e.target.value)} />
            </div>
          </div>
        </fieldset>

        {formError && <p className="text-sm text-destructive">{formError}</p>}

        <div className="flex justify-end">
          <Button type="submit" disabled={disabled || saving}>
            {saving ? "Salvando..." : "Salvar condições"}
          </Button>
        </div>
      </div>

      <aside className="h-fit space-y-3 rounded-lg border border-border bg-background p-5 lg:sticky lg:top-6">
        <h2 className="font-heading text-lg">Simulação</h2>
        <p className="text-xs text-muted-foreground">Como fica para o cliente, com o que está na tela.</p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th className="py-1.5 pr-2 font-medium">Produtos</th>
                <th className="py-1.5 pr-2 font-medium">Pix</th>
                <th className="py-1.5 font-medium">Cartão</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {examples.map((amount) => {
                const line = [{ unitPrice: amount, quantity: 1 }];
                const pix = orderTotals(line, "pix", draft);
                const card = orderTotals(line, "cartao", draft);
                return (
                  <tr key={amount}>
                    <td className="py-1.5 pr-2 align-top">
                      {formatBRL(amount)}
                      <span className="block text-muted-foreground">
                        {card.shipping === 0 ? "frete grátis" : `+ frete ${formatBRL(card.shipping)}`}
                      </span>
                    </td>
                    <td className="py-1.5 pr-2 align-top">{formatBRL(pix.total)}</td>
                    <td className="py-1.5 align-top">
                      {formatBRL(card.total)}
                      <span className="block text-muted-foreground">
                        {card.installments > 1
                          ? `${card.installments}x de ${formatBRL(round2(card.total / card.installments))}${
                              draft.installmentsInterestFree ? " sem juros" : ""
                            }`
                          : card.cardMaxInstallments > 1
                            ? null
                            : "só à vista"}
                        {card.cardMaxInstallments > card.installments && (
                          <span className="block">até {card.cardMaxInstallments}x com juros</span>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </aside>
    </form>
  );
}
