import { unstable_cache } from "next/cache";
import { getAllColors, getAllSizes, getCategories, getProducts, type ProductFilters } from "./products";
import { getCategoryBanner } from "./banners";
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

export const getCachedCategoryBanner = unstable_cache(
  async (categoryId: string) => getCategoryBanner(categoryId),
  ["store-category-banner"],
  options
);
