import { unstable_cache } from "next/cache";
import { getAllColors, getAllSizes, getCategories, getProducts, type ProductFilters } from "./products";
import { getStoreBanners } from "./banners";
import { getStoreSettings } from "./store-settings";
import { CATALOG_TAG } from "@/lib/revalidate-store";

/*
 * Versões em cache dos dados da vitrine, para páginas que não podem ser
 * cacheadas inteiras (ex.: /produtos, que muda conforme os filtros da URL).
 * Os argumentos entram na chave do cache. Renovados a cada 60s e na hora
 * por revalidateStore() quando o painel salva algo.
 */
const options = { revalidate: 60, tags: [CATALOG_TAG] };

export const getCachedCategories = unstable_cache(
  async () => getCategories(),
  ["store-categories"],
  options
);

export const getCachedColors = unstable_cache(
  async () => getAllColors(),
  ["store-colors"],
  options
);

export const getCachedSizes = unstable_cache(
  async () => getAllSizes(),
  ["store-sizes"],
  options
);

export const getCachedProducts = unstable_cache(
  async (filters: ProductFilters) => getProducts(filters),
  ["store-products"],
  options
);

export const getCachedStoreBanners = unstable_cache(
  async () => getStoreBanners(),
  ["store-banners"],
  options
);

/**
 * Categorias que têm pelo menos um produto ativo com estoque positivo
 * (para a vitrine não mostrar categorias vazias).
 */
export async function getCachedCategoriesInStock() {
  const [categories, products] = await Promise.all([
    getCachedCategories(),
    getCachedProducts({}),
  ]);
  const withStock = new Set(
    products
      .filter((p) => p.category_id && p.variants.some((v) => v.stock_quantity > 0))
      .map((p) => p.category_id)
  );
  return categories.filter((c) => withStock.has(c.id));
}

/** Condições de pagamento e frete (Painel → Pagamentos) para a vitrine. */
export const getCachedStoreSettings = unstable_cache(
  async () => (await getStoreSettings()).settings,
  ["store-settings"],
  options
);
