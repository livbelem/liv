"use client";

import { Truck } from "lucide-react";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useStoreSettings } from "./store-settings-provider";

/** "Faltam R$ X para o frete grátis" com barra de progresso (sacola). */
export function FreeShippingProgress({ subtotal, className }: { subtotal: number; className?: string }) {
  const { freeShippingMin } = useStoreSettings();
  if (subtotal <= 0) return null;

  const missing = Math.max(0, freeShippingMin - subtotal);
  const progress = freeShippingMin > 0 ? Math.min(100, (subtotal / freeShippingMin) * 100) : 100;

  return (
    <div className={cn("space-y-1.5", className)}>
      <p className="flex items-center gap-1.5 text-xs">
        <Truck className="size-3.5 shrink-0" strokeWidth={1.75} />
        {missing > 0 ? (
          <span>
            Faltam <strong className="font-medium">{formatBRL(missing)}</strong> para o frete grátis
          </span>
        ) : (
          <span className="font-medium text-[color:var(--liv-wine)]">Você ganhou frete grátis!</span>
        )}
      </p>
      <div className="h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-full rounded-full bg-[color:var(--liv-brown)] transition-[width]" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
