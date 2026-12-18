"use client";

import { useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { PriceTag } from "@/components/store/price-tag";
import { VariantSelector } from "@/components/store/variant-selector";
import { ProductGallery } from "@/components/store/product-gallery";
import { PaymentHints } from "@/components/store/payment-hints";
import { useStoreSettings } from "@/components/store/store-settings-provider";
import { formatBRL } from "@/lib/format";
import type { ProductWithRelations } from "@/lib/database.types";

export function ProductDetail({ product }: { product: ProductWithRelations }) {
  const colors = Array.from(new Set(product.variants.map((v) => v.color_name)));
  const firstAvailableColor =
    colors.find((name) =>
      product.variants.some((v) => v.color_name === name && v.stock_quantity > 0)
    ) ?? colors[0];

  const settings = useStoreSettings();
  const [selectedColor, setSelectedColor] = useState<string | undefined>(
    firstAvailableColor
  );

  const colorImages: Record<string, string> = {};
  for (const img of [...(product.images ?? [])].sort((a, b) => a.position - b.position)) {
    if (img.color_name && !(img.color_name in colorImages)) {
      colorImages[img.color_name] = img.url;
    }
  }

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ProductGallery
          productSlug={product.slug}
          productName={product.name}
          images={product.images ?? []}
          selectedColor={selectedColor}
        />
      </div>

      <div className="lg:sticky lg:top-24 lg:h-fit">
        {product.category && (
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {product.category.name}
          </p>
        )}
        <h1 className="mt-1 font-heading text-3xl">{product.name}</h1>
        <PriceTag
          price={product.base_price}
          compareAtPrice={product.compare_at_price}
          size="lg"
          className="mt-3"
        />
        <PaymentHints price={product.base_price} className="mt-2" />

        {product.description && (
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            {product.description}
          </p>
        )}

        <div className="mt-6">
          <VariantSelector
            productSlug={product.slug}
            productName={product.name}
            basePrice={product.base_price}
            coverImage={product.cover_image}
            colorImages={colorImages}
            variants={product.variants}
            selectedColor={selectedColor}
            onSelectColor={setSelectedColor}
          />
        </div>

        <Accordion type="single" collapsible className="mt-8">
          <AccordionItem value="details">
            <AccordionTrigger>Detalhes do produto</AccordionTrigger>
            <AccordionContent>
              Peça LIV Moda Casual — o básico que acompanha você. Consulte a
              tabela de medidas antes de comprar.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="shipping">
            <AccordionTrigger>Entrega e trocas</AccordionTrigger>
            <AccordionContent>
              Frete grátis para compras a partir de {formatBRL(settings.freeShippingMin)}.
              Trocas gratuitas em até 7 dias após o recebimento.
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>
    </div>
  );
}
