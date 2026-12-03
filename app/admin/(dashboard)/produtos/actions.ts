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

type SupabaseServer = Awaited<ReturnType<typeof createClient>>;

/** Linhas da grade tamanho x cor (sem estoque: o estoque entra via movimentação). */
function buildVariantRows(productId: string, data: ProductInput) {
  const rows: {
    product_id: string;
    size: string;
    color_name: string;
    color_hex: string;
    sku: string;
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

/** Traduz erros do Postgres que o lojista consegue resolver. */
function friendlyDbError(message: string): string {
  if (message.includes("products_slug_key")) {
    return "Já existe um produto com este slug (URL). Altere o slug e tente de novo.";
  }
  if (message.includes("product_variants_sku_key")) {
    return "Já existe outra variação com o mesmo SKU. Altere o slug do produto.";
  }
  if (message.includes("product_variants_product_id_size_color_name_key")) {
    return "Há cores repetidas no produto: cada cor precisa de um nome diferente.";
  }
  return message;
}

/**
 * Leva o estoque de cada variação ao valor da grade registrando a diferença
 * como movimentação (fica no histórico do Estoque, em vez de sobrescrever).
 */
async function syncStock(
  supabase: SupabaseServer,
  productId: string,
  data: ProductInput,
  type: "entrada" | "ajuste"
): Promise<string | null> {
  const wanted = new Map(data.stock.map((s) => [`${s.size}__${s.colorName}`, s.quantity]));

  const { data: variants, error } = await supabase
    .from("product_variants")
    .select("id, size, color_name, stock_quantity")
    .eq("product_id", productId);
  if (error) return error.message;

  for (const v of variants ?? []) {
    const target = wanted.get(`${v.size}__${v.color_name}`);
    if (target === undefined) continue;
    const diff = target - v.stock_quantity;
    if (diff === 0) continue;

    const { error: moveError } = await supabase.rpc("fn_register_stock_movement", {
      p_variant_id: v.id,
      p_type: diff > 0 && type === "entrada" ? "entrada" : "ajuste",
      p_quantity: diff,
      p_note: type === "entrada" ? "Estoque inicial do produto" : "Ajuste pela grade do produto",
      p_reference_type: "manual",
    });
    if (moveError) return moveError.message;
  }

  return null;
}

function revalidateProduct(slug?: string) {
  revalidatePath("/admin/produtos");
  revalidatePath("/admin/estoque");
  revalidatePath("/produtos");
  revalidatePath("/");
  if (slug) revalidatePath(`/produtos/${slug}`);
}

export async function createProduct(input: ProductInput): Promise<ActionResult> {
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const supabase = await createClient();
  const { colors, categoryId, basePrice, compareAtPrice, ...rest } = parsed.data;

  const coverImage = colors[0]?.photos[0] ?? null;

  const { data: product, error } = await supabase
    .from("products")
    .insert({
      name: rest.name,
      slug: rest.slug,
      description: rest.description || null,
      status: rest.status,
      category_id: categoryId || null,
      base_price: basePrice,
      compare_at_price: compareAtPrice || null,
      cover_image: coverImage,
    })
    .select("id")
    .single();

  if (error || !product) {
    return {
      ok: false,
      error: friendlyDbError(error?.message ?? "Não foi possível criar o produto."),
    };
  }

  // se algo falhar daqui em diante, desfaz o produto para não deixar um
  // cadastro pela metade (que travaria o slug numa nova tentativa)
  async function rollback(message: string): Promise<ActionResult> {
    await supabase.from("products").delete().eq("id", product!.id);
    return { ok: false, error: friendlyDbError(message) };
  }

  const { error: variantsError } = await supabase
    .from("product_variants")
    .insert(buildVariantRows(product.id, parsed.data));
  if (variantsError) return rollback(variantsError.message);

  const imageRows = buildImageRows(product.id, parsed.data);
  if (imageRows.length > 0) {
    const { error: imagesError } = await supabase.from("product_images").insert(imageRows);
    if (imagesError) return rollback(imagesError.message);
  }

  const stockError = await syncStock(supabase, product.id, parsed.data, "entrada");
  if (stockError) return rollback(stockError);

  revalidateProduct(parsed.data.slug);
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
  const { colors, categoryId, basePrice, compareAtPrice, ...rest } = parsed.data;

  const { data: before } = await supabase
    .from("products")
    .select("slug")
    .eq("id", productId)
    .single();

  const coverImage = colors[0]?.photos[0] ?? null;

  const { error } = await supabase
    .from("products")
    .update({
      name: rest.name,
      slug: rest.slug,
      description: rest.description || null,
      status: rest.status,
      category_id: categoryId || null,
      base_price: basePrice,
      compare_at_price: compareAtPrice || null,
      cover_image: coverImage,
    })
    .eq("id", productId);

  if (error) return { ok: false, error: friendlyDbError(error.message) };

  // cores renomeadas: renomeia as variações existentes (mantém estoque e histórico)
  for (const color of colors) {
    const from = color.originalName?.trim();
    if (!from || from === color.name) continue;
    const { error: renameError } = await supabase
      .from("product_variants")
      .update({ color_name: color.name })
      .eq("product_id", productId)
      .eq("color_name", from);
    if (renameError) return { ok: false, error: friendlyDbError(renameError.message) };
  }

  const newRows = buildVariantRows(productId, parsed.data);

  const { error: upsertError } = await supabase
    .from("product_variants")
    .upsert(newRows, { onConflict: "product_id,size,color_name" });

  if (upsertError) return { ok: false, error: friendlyDbError(upsertError.message) };

  const { data: existingVariants } = await supabase
    .from("product_variants")
    .select("id, size, color_name, stock_quantity")
    .eq("product_id", productId);

  const validKeys = new Set(newRows.map((r) => `${r.size}__${r.color_name}`));
  const stale = (existingVariants ?? []).filter(
    (v) => !validKeys.has(`${v.size}__${v.color_name}`)
  );

  // variações que saíram da grade: remove; se já estiverem em alguma compra,
  // o banco impede a exclusão — então só zera o estoque delas
  const kept: string[] = [];
  for (const v of stale) {
    const { error: deleteError } = await supabase
      .from("product_variants")
      .delete()
      .eq("id", v.id);
    if (!deleteError) continue;
    kept.push(`${v.color_name} ${v.size}`);
    if (v.stock_quantity > 0) {
      await supabase.rpc("fn_register_stock_movement", {
        p_variant_id: v.id,
        p_type: "ajuste",
        p_quantity: -v.stock_quantity,
        p_note: "Variação removida da grade do produto",
        p_reference_type: "manual",
      });
    }
  }

  await supabase
    .from("product_images")
    .delete()
    .eq("product_id", productId)
    .not("color_name", "is", null);

  const imageRows = buildImageRows(productId, parsed.data);
  if (imageRows.length > 0) {
    const { error: imagesError } = await supabase.from("product_images").insert(imageRows);
    if (imagesError) return { ok: false, error: imagesError.message };
  }

  const stockError = await syncStock(supabase, productId, parsed.data, "ajuste");
  if (stockError) return { ok: false, error: stockError };

  revalidateProduct(parsed.data.slug);
  if (before?.slug && before.slug !== parsed.data.slug) revalidatePath(`/produtos/${before.slug}`);

  if (kept.length > 0) {
    return {
      ok: true,
      id: productId,
      error: `Produto salvo, mas ${kept.join(", ")} não foi removido porque já aparece em compras.`,
    };
  }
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
  // produto saiu da loja: renova todas as páginas em cache (inclusive a dele)
  revalidatePath("/", "layout");
  return { ok: true };
}
