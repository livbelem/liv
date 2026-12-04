import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { ProductForm } from "@/components/admin/product-form";
import { getCategories } from "@/lib/data/products";
import { sortSizes } from "@/lib/sizes";
import type { ProductInput } from "@/lib/validations/product";
import type { ProductWithRelations } from "@/lib/database.types";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!isSupabaseConfigured()) notFound();

  const { id } = await params;
  const supabase = await createClient();

  const [{ data: product }, categories] = await Promise.all([
    supabase
      .from("products")
      .select("*, category:categories(*), images:product_images(*), variants:product_variants(*)")
      .eq("id", id)
      .single()
      .returns<ProductWithRelations>(),
    getCategories(),
  ]);

  if (!product) notFound();

  const colorOrder: string[] = [];
  const colorMeta = new Map<string, string>();
  for (const v of product.variants) {
    if (!colorMeta.has(v.color_name)) {
      colorOrder.push(v.color_name);
      colorMeta.set(v.color_name, v.color_hex ?? "#482e22");
    }
  }

  const photosByColor = new Map<string, string[]>();
  for (const img of [...product.images].sort((a, b) => a.position - b.position)) {
    if (!img.color_name) continue;
    const list = photosByColor.get(img.color_name) ?? [];
    list.push(img.url);
    photosByColor.set(img.color_name, list);
  }

  const defaultValues: ProductInput = {
    name: product.name,
    slug: product.slug,
    description: product.description ?? "",
    categoryId: product.category_id,
    basePrice: product.base_price,
    compareAtPrice: product.compare_at_price,
    status: product.status,
    lowStockThreshold: product.variants[0]?.low_stock_threshold ?? 5,
    colors: colorOrder.map((name) => ({
      name,
      hex: colorMeta.get(name) ?? "#482e22",
      photos: photosByColor.get(name) ?? [],
    })),
    sizes: sortSizes(Array.from(new Set(product.variants.map((v) => v.size)))),
    stock: product.variants.map((v) => ({
      size: v.size,
      colorName: v.color_name,
      quantity: v.stock_quantity,
    })),
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl">Editar produto</h1>
        <p className="text-sm text-muted-foreground">{product.name}</p>
      </div>
      <ProductForm categories={categories} productId={product.id} defaultValues={defaultValues} />
    </div>
  );
}
