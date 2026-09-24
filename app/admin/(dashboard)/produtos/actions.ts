"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { productSchema, type ProductInput } from "@/lib/validations/product";

export interface ActionResult {
  ok: boolean;
  error?: string;
  id?: string;
}

function slugifyColor(name: string) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function buildVariantRows(productId: string, data: ProductInput) {
  const stockMap = new Map(
    data.stock.map((s) => [`${s.size}__${s.colorName}`, s.quantity])
  );

  const rows: {
    product_id: string;
    size: string;
    color_name: string;
    color_hex: string;
    sku: string;
    stock_quantity: number;
    low_stock_threshold: number;
  }[] = [];

  for (const color of data.colors) {
    for (const size of data.sizes) {
      rows.push({
        product_id: productId,
        size,
        color_name: color.name,
        color_hex: color.hex,
        sku: `${data.slug}-${size}-${slugifyColor(color.name)}`.toLowerCase(),
        stock_quantity: stockMap.get(`${size}__${color.name}`) ?? 0,
        low_stock_threshold: data.lowStockThreshold,
      });
    }
  }

  return rows;
}

function buildImageRows(productId: string, data: ProductInput) {
  const rows: {
    product_id: string;
    url: string;
    position: number;
    color_name: string;
  }[] = [];

  data.colors.forEach((color) => {
    color.photos.forEach((url, position) => {
      rows.push({ product_id: productId, url, position, color_name: color.name });
    });
  });

  return rows;
}

export async function createProduct(input: ProductInput): Promise<ActionResult> {
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const supabase = await createClient();
  const { colors, sizes, stock, categoryId, basePrice, compareAtPrice, lowStockThreshold, ...rest } =
    parsed.data;

  const coverImage = colors[0]?.photos[0] ?? null;

  const { data: product, error } = await supabase
    .from("products")
    .insert({
      ...rest,
      category_id: categoryId || null,
      base_price: basePrice,
      compare_at_price: compareAtPrice || null,
      cover_image: coverImage,
    })
    .select("id")
    .single();

  if (error || !product) {
    return { ok: false, error: error?.message ?? "Não foi possível criar o produto." };
  }

  const { error: variantsError } = await supabase
    .from("product_variants")
    .insert(buildVariantRows(product.id, parsed.data));

  if (variantsError) return { ok: false, error: variantsError.message };

  const imageRows = buildImageRows(product.id, parsed.data);
  if (imageRows.length > 0) {
    const { error: imagesError } = await supabase.from("product_images").insert(imageRows);
    if (imagesError) return { ok: false, error: imagesError.message };
  }

  revalidatePath("/admin/produtos");
  revalidatePath("/produtos");
  revalidatePath("/");
  return { ok: true, id: product.id };
}

export async function updateProduct(
  productId: string,
  input: ProductInput
): Promise<ActionResult> {
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const supabase = await createClient();
  const { colors, sizes, stock, categoryId, basePrice, compareAtPrice, lowStockThreshold, ...rest } =
    parsed.data;

  const coverImage = colors[0]?.photos[0] ?? null;

  const { error } = await supabase
    .from("products")
    .update({
      ...rest,
      category_id: categoryId || null,
      base_price: basePrice,
      compare_at_price: compareAtPrice || null,
      cover_image: coverImage,
    })
    .eq("id", productId);

  if (error) return { ok: false, error: error.message };

  const newRows = buildVariantRows(productId, parsed.data);

  const { error: upsertError } = await supabase
    .from("product_variants")
    .upsert(newRows, { onConflict: "product_id,size,color_name" });

  if (upsertError) return { ok: false, error: upsertError.message };

  const { data: existingVariants } = await supabase
    .from("product_variants")
    .select("id, size, color_name")
    .eq("product_id", productId);

  const validKeys = new Set(newRows.map((r) => `${r.size}__${r.color_name}`));
  const staleIds = (existingVariants ?? [])
    .filter((v) => !validKeys.has(`${v.size}__${v.color_name}`))
    .map((v) => v.id);

  if (staleIds.length > 0) {
    await supabase.from("product_variants").delete().in("id", staleIds);
  }

  await supabase.from("product_images").delete().eq("product_id", productId).not("color_name", "is", null);

  const imageRows = buildImageRows(productId, parsed.data);
  if (imageRows.length > 0) {
    const { error: imagesError } = await supabase.from("product_images").insert(imageRows);
    if (imagesError) return { ok: false, error: imagesError.message };
  }

  revalidatePath("/admin/produtos");
  revalidatePath(`/produtos/${parsed.data.slug}`);
  revalidatePath("/produtos");
  revalidatePath("/");
  return { ok: true, id: productId };
}

export async function saveColorPhotos(
  productId: string,
  colorName: string,
  photos: string[]
): Promise<ActionResult> {
  const name = colorName.trim();
  if (!name) return { ok: false, error: "Dê um nome à cor antes de enviar fotos." };

  const supabase = await createClient();

  const { error: deleteError } = await supabase
    .from("product_images")
    .delete()
    .eq("product_id", productId)
    .eq("color_name", name);
  if (deleteError) return { ok: false, error: deleteError.message };

  if (photos.length > 0) {
    const { error: insertError } = await supabase.from("product_images").insert(
      photos.map((url, position) => ({
        product_id: productId,
        url,
        position,
        color_name: name,
      }))
    );
    if (insertError) return { ok: false, error: insertError.message };
  }

  const { data: firstVariant } = await supabase
    .from("product_variants")
    .select("color_name")
    .eq("product_id", productId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  let cover: string | null = null;
  if (firstVariant) {
    const { data: firstImage } = await supabase
      .from("product_images")
      .select("url")
      .eq("product_id", productId)
      .eq("color_name", firstVariant.color_name)
      .order("position", { ascending: true })
      .limit(1)
      .maybeSingle();
    cover = firstImage?.url ?? null;
  }

  const { data: product } = await supabase
    .from("products")
    .update({ cover_image: cover })
    .eq("id", productId)
    .select("slug")
    .single();

  revalidatePath("/");
  revalidatePath("/produtos");
  if (product) revalidatePath(`/produtos/${product.slug}`);
  return { ok: true };
}

export async function archiveProduct(productId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .update({ status: "archived" })
    .eq("id", productId);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/produtos");
  revalidatePath("/produtos");
  return { ok: true };
}
