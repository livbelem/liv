"use client";

import { useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FinancialKind } from "@/lib/database.types";

const STATUS_OPTIONS = [
  { value: "all", label: "Todas" },
  { value: "open", label: "Em aberto" },
  { value: "overdue", label: "Vencidas" },
  { value: "paid", label: "Pagas / recebidas" },
  { value: "cancelled", label: "Canceladas" },
];

export function EntriesFilters({ kind }: { kind: FinancialKind }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [status, setStatus] = useState(searchParams.get("status") ?? "all");
  const [from, setFrom] = useState(searchParams.get("de") ?? "");
  const [to, setTo] = useState(searchParams.get("ate") ?? "");
  const [q, setQ] = useState(searchParams.get("q") ?? "");

  function paramsString(next: { status: string; from: string; to: string; q: string }) {
    const params = new URLSearchParams();
    if (next.status && next.status !== "all") params.set("status", next.status);
    if (next.from) params.set("de", next.from);
    if (next.to) params.set("ate", next.to);
    if (next.q.trim()) params.set("q", next.q.trim());
    return params.toString();
  }

  function apply(next = { status, from, to, q }) {
    const qs = paramsString(next);
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  const exportParams = new URLSearchParams({ tipo: kind });
  if (status !== "all") exportParams.set("status", status);
  if (from) exportParams.set("de", from);
  if (to) exportParams.set("ate", to);
  if (q.trim()) exportParams.set("q", q.trim());

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      className="flex flex-wrap items-end gap-3"
    >
      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">Situação</label>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            apply({ status: e.target.value, from, to, q });
          }}
          className="flex h-9 w-44 rounded-md border border-input bg-background px-3 text-base md:text-sm"
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">Vencimento de</label>
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
      </div>
      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">até</label>
        <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
      </div>

      <div className="relative min-w-52 flex-1">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar descrição ou fornecedor/cliente"
          className="pl-9"
        />
      </div>

      <Button type="submit" variant="secondary">
        Filtrar
      </Button>
      <Button asChild variant="outline">
        <a href={`/admin/financeiro/export?${exportParams.toString()}`}>
          <Download className="size-4" /> CSV
        </a>
      </Button>
    </form>
  );
}
