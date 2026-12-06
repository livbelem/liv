import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createPublicClient } from "@/lib/supabase/public";
import { sortSizes } from "@/lib/sizes";
import { isOnOffer } from "@/lib/product-utils";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import type { ProductWithRelations } from "@/lib/database.types";

export interface ProductFilters {
  categorySlug?: string;
  size?: string;
  color?: string;
  minPrice?: number;
  maxPrice?: number;
  search?: string;
  /** só produtos em promoção (preço antigo maior que o atual) */
  onlyOffers?: boolean;
}



const PRODUCT_SELECT =
  "*, category:categories(*), images:product_images(*), variants:product_variants(*)";

export async function getCategories() {
  if (!isSupabaseConfigured()) return [];
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("name");

  if (error) throw error;
  return data;
}

export async function getProducts(
  filters: ProductFilters = {}
): Promise<ProductWithRelations[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = createPublicClient();
  let query = supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("status", "active")
    .order("created_at", { ascending: false });

  if (filters.categorySlug) {
    const { data: category } = await supabase
      .from("categories")
      .select("id")
      .eq("slug", filters.categorySlug)
      .single();
    if (category) query = query.eq("category_id", category.id);
  }

  if (filters.minPrice !== undefined) {
    query = query.gte("base_price", filters.minPrice);
  }
  if (filters.maxPrice !== undefined) {
    query = query.lte("base_price", filters.maxPrice);
  }
  if (filters.search) {
    // % e _ são curingas no ilike: escapa para buscar o texto literal
    const term = filters.search.trim().slice(0, 80).replace(/[\\%_]/g, (c) => "\\" + c);
    if (term) query = query.ilike("name", `%${term}%`);
  }

  const { data, error } = await query;
  if (error) throw error;

  let products = (data ?? []) as unknown as ProductWithRelations[];

  // filtros de tamanho/cor dependem da grade (variants), aplicados em memória
  if (filters.size) {
    products = products.filter((p) =>
      p.variants.some((v) => v.size === filters.size)
    );
  }
  if (filters.color) {
    products = products.filter((p) =>
      p.variants.some((v) => v.color_name === filters.color)
    );
  }
  if (filters.onlyOffers) {
    products = products.filter(isOnOffer);
  }

  return products;
}

export async function getFeaturedProducts(limit = 8) {
  if (!isSupabaseConfigured()) return [];
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as unknown as ProductWithRelations[];
}

export const getProductBySlug = cache(async function getProductBySlug(
  slug: string
): Promise<ProductWithRelations | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("slug", slug)
    .eq("status", "active")
    .single();

  if (error) return null;
  return data as unknown as ProductWithRelations;
});

/** Tamanhos que existem em produtos ativos, na ordem padrão (para o filtro da loja). */
export async function getAllSizes(): Promise<string[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("product_variants")
    .select("size, product:products!inner(status)")
    .eq("product.status", "active");

  if (error) throw error;
  return sortSizes(Array.from(new Set((data ?? []).map((v) => v.size))));
}

export async function getAllColors() {
  if (!isSupabaseConfigured()) return [];
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("product_variants")
    .select("color_name, color_hex");

  if (error) throw error;

  const map = new Map<string, string | null>();
  for (const v of data ?? []) map.set(v.color_name, v.color_hex);
  return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
}

export interface AdminProductListItem {
  id: string;
  name: string;
  slug: string;
  base_price: number;
  status: string;
  variants: { stock_quantity: number }[];
}

export async function getAdminProductsList(): Promise<AdminProductListItem[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("id, name, slug, base_price, status, variants:product_variants(stock_quantity)")
    .order("created_at", { ascending: false })
    .returns<AdminProductListItem[]>();

  return data ?? [];
}

// funções puras usadas também no navegador: moradas em lib/product-utils.ts
export { getAvailableColors, getAvailableSizes, isOnOffer } from "@/lib/product-utils";
