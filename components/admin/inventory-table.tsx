"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, Search, SquarePen } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { sortSizes } from "@/lib/sizes";
import { setVariantStock } from "@/app/admin/(dashboard)/estoque/actions";
import type { InventoryProduct } from "@/lib/data/stock";

function EditableStockCell({
  variantId,
  initialQuantity,
  threshold,
}: {
  variantId: string;
  initialQuantity: number;
  threshold: number;
}) {
  const [current, setCurrent] = useState(initialQuantity);
  const [value, setValue] = useState(String(initialQuantity));
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  async function save() {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 0) {
      toast.error("Quantidade inválida.");
      setValue(String(current));
      setEditing(false);
      return;
    }
    if (parsed === current) {
      setEditing(false);
      return;
    }
    setSaving(true);
    const result = await setVariantStock(variantId, parsed);
    setSaving(false);
    setEditing(false);
    if (!result.ok) {
      toast.error(result.error ?? "Não foi possível atualizar o estoque.");
      setValue(String(current));
      return;
    }
    setCurrent(parsed);
    toast.success("Estoque atualizado.");
  }

  if (editing) {
    return (
      <input
        autoFocus
        type="number"
        min="0"
        value={value}
        disabled={saving}
        onChange={(e) => setValue(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") {
            setValue(String(current));
            setEditing(false);
          }
        }}
        className="w-16 rounded-md border border-primary bg-background px-2 py-1 text-center text-sm outline-none"
      />
    );
  }

  const isLow = current <= threshold;

  return (
    <button
      type="button"
      onClick={() => {
        setValue(String(current));
        setEditing(true);
      }}
      title="Clique para ajustar"
      className={cn(
        "w-16 rounded-md border border-transparent px-2 py-1 text-center text-sm hover:border-border hover:bg-muted",
        isLow && "font-medium text-accent"
      )}
    >
      {current}
    </button>
  );
}

export function InventoryTable({ products }: { products: InventoryProduct[] }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const rows = products
    .map((p) => {
      const total = p.variants.reduce((s, v) => s + v.stock_quantity, 0);
      const hasLowStock = p.variants.some((v) => v.stock_quantity <= v.low_stock_threshold);
      return { ...p, total, hasLowStock };
    })
    .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    .filter((p) => !onlyLowStock || p.hasLowStock);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar produto..."
            className="pl-9"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={onlyLowStock}
            onChange={(e) => setOnlyLowStock(e.target.checked)}
            className="size-4 rounded border-input"
          />
          Somente estoque baixo
        </label>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-background">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="p-4">Produto</th>
              <th className="p-4">Categoria</th>
              <th className="p-4">Estoque total</th>
              <th className="p-4"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const isOpen = expanded.has(p.id);
              const colors = Array.from(new Set(p.variants.map((v) => v.color_name)));
              const sizes = sortSizes(Array.from(new Set(p.variants.map((v) => v.size))));

              return (
                <Fragment key={p.id}>
                  <tr
                    onClick={() => toggle(p.id)}
                    className="cursor-pointer border-b border-border/60 hover:bg-muted/40"
                  >
                    <td className="flex items-center gap-2 p-4 font-medium">
                      {isOpen ? (
                        <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                      )}
                      {p.name}
                    </td>
                    <td className="p-4 text-muted-foreground">{p.category?.name ?? "—"}</td>
                    <td className="p-4">
                      <span className={cn("font-medium", p.hasLowStock && "text-accent")}>
                        {p.total} un.
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      {p.hasLowStock && (
                        <Badge variant="outline" className="border-accent/40 text-accent">
                          Estoque baixo
                        </Badge>
                      )}
                    </td>
                  </tr>

                  {isOpen && (
                    <tr className="border-b border-border/60 bg-muted/20">
                      <td colSpan={4} className="p-5">
                        <div className="mb-3 flex items-center justify-between">
                          <p className="text-xs text-muted-foreground">
                            Clique numa quantidade pra ajustar rapidamente.
                          </p>
                          <Link
                            href={`/admin/produtos/${p.id}/editar`}
                            className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                          >
                            <SquarePen className="size-3.5" />
                            Editar produto
                          </Link>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="text-sm">
                            <thead>
                              <tr>
                                <th className="py-1.5 pr-6 text-left text-xs font-medium text-muted-foreground">
                                  Cor
                                </th>
                                {sizes.map((size) => (
                                  <th
                                    key={size}
                                    className="px-2 py-1.5 text-center text-xs font-medium text-muted-foreground"
                                  >
                                    {size}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {colors.map((colorName) => {
                                const photo = p.images.find(
                                  (img) => img.color_name === colorName
                                )?.url;
                                const hex =
                                  p.variants.find((v) => v.color_name === colorName)
                                    ?.color_hex ?? "#ccc";

                                return (
                                  <tr key={colorName}>
                                    <td className="py-1.5 pr-6">
                                      <div className="flex items-center gap-2">
                                        {photo ? (
                                          // eslint-disable-next-line @next/next/no-img-element
                                          <img
                                            src={photo}
                                            alt=""
                                            className="size-7 shrink-0 rounded object-cover"
                                          />
                                        ) : (
                                          <span
                                            className="size-7 shrink-0 rounded"
                                            style={{ backgroundColor: hex }}
                                          />
                                        )}
                                        <span className="whitespace-nowrap">{colorName}</span>
                                      </div>
                                    </td>
                                    {sizes.map((size) => {
                                      const variant = p.variants.find(
                                        (v) => v.color_name === colorName && v.size === size
                                      );
                                      return (
                                        <td key={size} className="px-2 py-1.5 text-center">
                                          {variant ? (
                                            <EditableStockCell
                                              variantId={variant.id}
                                              initialQuantity={variant.stock_quantity}
                                              threshold={variant.low_stock_threshold}
                                            />
                                          ) : (
                                            <span className="text-muted-foreground">—</span>
                                          )}
                                        </td>
                                      );
                                    })}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}

            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="p-8 text-center text-sm text-muted-foreground">
                  Nenhum produto encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
