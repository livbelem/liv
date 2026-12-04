"use client";

import { useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCart } from "@/store/cart";
import { toast } from "sonner";
import type { ProductVariant } from "@/lib/database.types";
import { compareSizes } from "@/lib/sizes";

export function VariantSelector({
  productSlug,
  productName,
  basePrice,
  coverImage,
  colorImages,
  variants,
  selectedColor,
  onSelectColor,
}: {
  productSlug: string;
  productName: string;
  basePrice: number;
  coverImage: string | null;
  colorImages: Record<string, string>;
  variants: ProductVariant[];
  selectedColor: string | undefined;
  onSelectColor: (color: string) => void;
}) {
  const colors = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const v of variants) map.set(v.color_name, v.color_hex);
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [variants]);

  const [selectedSize, setSelectedSize] = useState<string | undefined>();
  const [quantity, setQuantity] = useState(1);

  const sizesForColor = useMemo(
    () =>
      variants
        .filter((v) => v.color_name === selectedColor)
        .sort((a, b) => compareSizes(a.size, b.size)),
    [variants, selectedColor]
  );

  const selectedVariant = useMemo(
    () => variants.find((v) => v.color_name === selectedColor && v.size === selectedSize),
    [variants, selectedColor, selectedSize]
  );

  const addItem = useCart((s) => s.addItem);

  function handleAddToCart() {
    if (!selectedVariant) {
      toast.error("Escolha tamanho e cor antes de adicionar.");
      return;
    }
    if (selectedVariant.stock_quantity < 1) {
      toast.error("Essa variação está indisponível no momento.");
      return;
    }

    addItem(
      {
        variantId: selectedVariant.id,
        productSlug,
        productName,
        size: selectedVariant.size,
        colorName: selectedVariant.color_name,
        colorHex: selectedVariant.color_hex,
        unitPrice: selectedVariant.price_override ?? basePrice,
        image: colorImages[selectedVariant.color_name] ?? coverImage,
        stockQuantity: selectedVariant.stock_quantity,
      },
      quantity
    );
    toast.success("Adicionado à sacola.");
    setQuantity(1);
  }

  return (
    <div className="space-y-6">
      {colors.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium">
            Cor{selectedColor ? `: ${selectedColor}` : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            {colors.map((c) => {
              const hasStock = variants.some(
                (v) => v.color_name === c.name && v.stock_quantity > 0
              );
              return (
                <button
                  key={c.name}
                  disabled={!hasStock}
                  onClick={() => {
                    onSelectColor(c.name);
                    setSelectedSize(undefined);
                  }}
                  title={c.name}
                  className={cn(
                    "size-9 rounded-full border-2 transition-transform disabled:cursor-not-allowed disabled:opacity-30",
                    selectedColor === c.name
                      ? "border-primary scale-110"
                      : "border-border"
                  )}
                  style={{ backgroundColor: c.hex ?? "#ccc" }}
                />
              );
            })}
          </div>
        </div>
      )}

      <div>
        <p className="mb-2 text-sm font-medium">
          Tamanho{selectedSize ? `: ${selectedSize}` : ""}
        </p>
        <div className="flex flex-wrap gap-2">
          {sizesForColor.map((v) => (
            <button
              key={v.id}
              disabled={v.stock_quantity < 1}
              onClick={() => setSelectedSize(v.size)}
              className={cn(
                "flex h-10 min-w-10 items-center justify-center rounded-md border px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-30 disabled:line-through",
                selectedSize === v.size
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border hover:bg-muted"
              )}
            >
              {v.size}
            </button>
          ))}
        </div>
        {selectedVariant && selectedVariant.stock_quantity <= selectedVariant.low_stock_threshold && (
          <p className="mt-2 text-xs text-accent">
            Últimas {selectedVariant.stock_quantity} unidades
          </p>
        )}
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center rounded-md border border-border">
          <button
            className="flex size-10 items-center justify-center disabled:opacity-40"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={quantity <= 1}
            aria-label="Diminuir quantidade"
          >
            <Minus className="size-3.5" />
          </button>
          <span className="w-8 text-center text-sm">{quantity}</span>
          <button
            className="flex size-10 items-center justify-center disabled:opacity-40"
            onClick={() =>
              setQuantity((q) =>
                Math.min(selectedVariant?.stock_quantity ?? 1, q + 1)
              )
            }
            disabled={!selectedVariant || quantity >= selectedVariant.stock_quantity}
            aria-label="Aumentar quantidade"
          >
            <Plus className="size-3.5" />
          </button>
        </div>

        <Button size="lg" className="flex-1" onClick={handleAddToCart}>
          Adicionar à sacola
        </Button>
      </div>
    </div>
  );
}
