import type { Metadata } from "next";
import {
  getCachedCategories,
  getCachedColors,
  getCachedSizes,
  getCachedProducts,
  getCachedCategoryBanner,
} from "@/lib/data/catalog-cache";
import { ProductCard } from "@/components/store/product-card";
import { ProductFilters } from "@/components/store/product-filters";
import { CategoryBanner } from "@/components/store/category-banner";

export const metadata: Metadata = {
  title: "Produtos",
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ categoria?: string; tamanho?: string; cor?: string }>;
}) {
  const params = await searchParams;
  const [categories, colors, sizes, products] = await Promise.all([
    getCachedCategories(),
    getCachedColors(),
    getCachedSizes(),
    getCachedProducts({
      categorySlug: params.categoria || undefined,
      size: params.tamanho || undefined,
      color: params.cor || undefined,
    }),
  ]);

  const activeCategory = categories.find((c) => c.slug === params.categoria);
  const banner = activeCategory ? await getCachedCategoryBanner(activeCategory.id) : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {banner && <CategoryBanner banner={banner} />}

      <h1 className="font-heading text-3xl">
        {activeCategory ? activeCategory.name : "Todos os produtos"}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {products.length} {products.length === 1 ? "produto" : "produtos"}
      </p>

      <div className="mt-8 grid grid-cols-1 gap-10 md:grid-cols-[220px_1fr]">
        <aside className="md:sticky md:top-24 md:h-fit">
          <ProductFilters categories={categories} colors={colors} sizes={sizes} />
        </aside>

        <div>
          {products.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum produto encontrado com esses filtros.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
