"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Category } from "@/lib/database.types";

export function ProductFilters({
  categories,
  colors,
  sizes,
}: {
  categories: Category[];
  colors: { name: string; hex: string | null }[];
  /** tamanhos que existem nos produtos ativos, já na ordem padrão */
  sizes: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const activeCategory = searchParams.get("categoria");
  const activeSize = searchParams.get("tamanho");
  const activeColor = searchParams.get("cor");

  function updateParam(key: string, value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (value && params.get(key) === value) {
      params.delete(key);
    } else if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  const hasFilters =
    activeCategory || activeSize || activeColor || searchParams.get("busca") || searchParams.get("ofertas");

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-3 text-sm font-medium">Categoria</h3>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => updateParam("categoria", c.slug)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                activeCategory === c.slug
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border hover:bg-muted"
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {sizes.length > 0 && (
      <div>
        <h3 className="mb-3 text-sm font-medium">Tamanho</h3>
        <div className="flex flex-wrap gap-2">
          {sizes.map((size) => (
            <button
              key={size}
              onClick={() => updateParam("tamanho", size)}
              className={cn(
                "flex h-9 min-w-9 items-center justify-center rounded-md border px-2 text-xs font-medium transition-colors",
                activeSize === size
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border hover:bg-muted"
              )}
            >
              {size}
            </button>
          ))}
        </div>
      </div>
      )}

      {colors.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-medium">Cor</h3>
          <div className="flex flex-wrap gap-2">
            {colors.map((c) => (
              <button
                key={c.name}
                onClick={() => updateParam("cor", c.name)}
                title={c.name}
                className={cn(
                  "size-7 rounded-full border-2 transition-transform",
                  activeColor === c.name
                    ? "border-primary scale-110"
                    : "border-transparent"
                )}
                style={{ backgroundColor: c.hex ?? "#ccc" }}
              />
            ))}
          </div>
        </div>
      )}

      {hasFilters && (
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start px-0 text-muted-foreground"
          onClick={() => router.push(pathname, { scroll: false })}
        >
          Limpar filtros
        </Button>
      )}
    </div>
  );
}
