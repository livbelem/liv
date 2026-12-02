"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PERIOD_LABELS, type PeriodPreset } from "@/lib/finance-dates";
import { cn } from "@/lib/utils";

export function PeriodPicker({
  active,
  from,
  to,
}: {
  active: PeriodPreset | "custom";
  from: string;
  to: string;
}) {
  const router = useRouter();
  const [customFrom, setCustomFrom] = useState(from);
  const [customTo, setCustomTo] = useState(to);

  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(PERIOD_LABELS) as PeriodPreset[]).map((preset) => (
          <Link
            key={preset}
            href={`/admin/financeiro/resultados?periodo=${preset}`}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              active === preset
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:bg-muted"
            )}
          >
            {PERIOD_LABELS[preset]}
          </Link>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (customFrom && customTo && customFrom <= customTo) {
            router.push(`/admin/financeiro/resultados?de=${customFrom}&ate=${customTo}`);
          }
        }}
        className="flex items-end gap-2"
      >
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">De</label>
          <Input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="w-40" />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Até</label>
          <Input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="w-40" />
        </div>
        <Button type="submit" variant={active === "custom" ? "default" : "secondary"}>
          Aplicar
        </Button>
      </form>

      <Button asChild variant="outline">
        <a href={`/admin/financeiro/export?tipo=resultado&de=${from}&ate=${to}`}>
          <Download className="size-4" /> CSV
        </a>
      </Button>
    </div>
  );
}
