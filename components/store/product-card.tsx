import Link from "next/link";
import Image from "next/image";
import type { ProductWithRelations } from "@/lib/database.types";
import { ImagePlaceholder } from "./image-placeholder";
import { PriceTag } from "./price-tag";
import { PaymentHints } from "./payment-hints";
import { getAvailableColors } from "@/lib/product-utils";

export function ProductCard({ product }: { product: ProductWithRelations }) {
  const colors = getAvailableColors(product.variants).slice(0, 5);
  const cover = product.cover_image ?? product.images?.[0]?.url ?? null;
  const totalStock = product.variants.reduce(
    (s, v) => s + v.stock_quantity,
    0
  );

  return (
    <Link href={`/produtos/${product.slug}`} className="group block">
      <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-muted">
        {cover ? (
          <Image
            src={cover}
            alt={product.name}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <ImagePlaceholder
            seed={product.slug}
            className="h-full w-full transition-transform duration-500 group-hover:scale-105"
          />
        )}
        {totalStock === 0 && (
          <span className="absolute left-2 top-2 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium text-foreground">
            Esgotado
          </span>
        )}
        {product.compare_at_price && product.compare_at_price > product.base_price && (
          <span className="absolute right-2 top-2 rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">
            -{Math.round((1 - product.base_price / product.compare_at_price) * 100)}%
          </span>
        )}
      </div>

      <div className="mt-3 space-y-1.5">
        <h3 className="text-sm font-medium text-foreground line-clamp-1">
          {product.name}
        </h3>
        <PriceTag
          price={product.base_price}
          compareAtPrice={product.compare_at_price}
          size="sm"
        />
        <PaymentHints price={product.base_price} compact />
        {colors.length > 0 && (
          <div className="flex items-center gap-1 pt-0.5">
            {colors.map((c) => (
              <span
                key={c.name}
                title={c.name}
                className="size-3.5 rounded-full border border-border"
                style={{ backgroundColor: c.hex ?? "#ccc" }}
              />
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}
