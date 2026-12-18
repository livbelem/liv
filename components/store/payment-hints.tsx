"use client";

import { formatBRL } from "@/lib/format";
import { installmentLabel, pixUnitPrice } from "@/lib/store-settings";
import { cn } from "@/lib/utils";
import { useStoreSettings } from "./store-settings-provider";

/**
 * Preço no Pix e parcelamento de um produto, conforme Painel → Pagamentos.
 * compact (card): só o preço no Pix · completo (página do produto): Pix + parcelas.
 */
export function PaymentHints({
  price,
  compact = false,
  className,
}: {
  price: number;
  compact?: boolean;
  className?: string;
}) {
  const settings = useStoreSettings();
  const hasPix = settings.pixDiscountPercent > 0;
  const installments = compact ? null : installmentLabel(price, settings, formatBRL);
  if (!hasPix && !installments) return null;

  return (
    <div className={cn("space-y-0.5", compact ? "text-xs" : "text-sm", className)}>
      {hasPix && (
        <p className="text-[color:var(--liv-wine)]">
          <span className="font-medium">{formatBRL(pixUnitPrice(price, settings))}</span> no Pix
          {!compact && ` (${formatPercent(settings.pixDiscountPercent)} de desconto)`}
        </p>
      )}
      {installments && <p className="text-muted-foreground">ou {installments}</p>}
    </div>
  );
}

export function formatPercent(value: number): string {
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}
