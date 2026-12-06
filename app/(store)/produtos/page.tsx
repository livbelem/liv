import type { Metadata } from "next";
import { SlidersHorizontal } from "lucide-react";
import {
  getCachedCategories,
  getCachedColors,
  getCachedSizes,
  getCachedProducts,
  getCachedStoreBanners,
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
  searchParams: Promise<{
    categoria?: string;
    tamanho?: string;
    cor?: string;
    busca?: string;
    ofertas?: string;
  }>;
}) {
  const params = await searchParams;
  const search = params.busca?.trim().slice(0, 80) || undefined;
  const onlyOffers = params.ofertas === "1";

  const [categories, colors, sizes, products, banners] = await Promise.all([
    getCachedCategories(),
    getCachedColors(),
    getCachedSizes(),
    getCachedProducts({
      categorySlug: params.categoria || undefined,
      size: params.tamanho || undefined,
      color: params.cor || undefined,
      search,
      onlyOffers,
    }),
    getCachedStoreBanners(),
  ]);

  const activeCategory = categories.find((c) => c.slug === params.categoria);
  const banner = activeCategory
    ? banners.category_top.find((b) => b.category_id === activeCategory.id)
    : undefined;

  const title = search
    ? `Resultados para "${search}"`
    : activeCategory
      ? activeCategory.name
      : onlyOffers
        ? "Ofertas"
        : "Todos os produtos";

  const filters = <ProductFilters categories={categories} colors={colors} sizes={sizes} />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      {banner && <CategoryBanner banner={banner} />}

      <h1 className="font-heading text-2xl sm:text-3xl">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {products.length} {products.length === 1 ? "produto" : "produtos"}
      </p>

      {/* celular: filtros recolhidos num botão para não empurrar os produtos para baixo */}
      <details className="group mt-5 rounded-lg border border-border md:hidden">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
          <SlidersHorizontal className="size-4" /> Filtrar produtos
        </summary>
        <div className="border-t border-border p-4">{filters}</div>
      </details>

      <div className="mt-6 grid grid-cols-1 gap-10 md:mt-8 md:grid-cols-[200px_1fr] lg:grid-cols-[220px_1fr]">
        <aside className="hidden md:sticky md:top-36 md:block md:h-fit">
          {filters}
        </aside>

        <div>
          {products.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {search
                ? "Nenhum produto encontrado para essa busca. Tente outra palavra."
                : "Nenhum produto encontrado com esses filtros."}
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
