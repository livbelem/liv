"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Category } from "@/lib/database.types";

export interface CategoryResult {
  ok: boolean;
  error?: string;
  category?: Category;
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function revalidateCatalog() {
  revalidatePath("/admin/produtos", "layout");
  revalidatePath("/admin/banners", "layout");
  revalidatePath("/produtos");
  revalidatePath("/");
}

export async function createCategory(rawName: string): Promise<CategoryResult> {
  const name = rawName.trim().replace(/\s+/g, " ");
  if (name.length < 2) return { ok: false, error: "Informe o nome da categoria." };
  if (name.length > 60) return { ok: false, error: "Nome muito longo (máximo 60 letras)." };

  const baseSlug = slugify(name);
  if (!baseSlug) return { ok: false, error: "Use letras ou números no nome." };

  const supabase = await createClient();

  const { data: existing } = await supabase.from("categories").select("name, slug");
  if (existing?.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    return { ok: false, error: "Já existe uma categoria com este nome." };
  }

  // garante slug único (ex.: "calcas", "calcas-2")
  const taken = new Set(existing?.map((c) => c.slug));
  let slug = baseSlug;
  for (let i = 2; taken.has(slug); i++) slug = `${baseSlug}-${i}`;

  const { data, error } = await supabase
    .from("categories")
    .insert({ name, slug })
    .select("*")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Não foi possível criar a categoria." };
  }

  revalidateCatalog();
  return { ok: true, category: data };
}

/** Quantos produtos e banners estão ligados à categoria (para avisar antes de remover). */
export async function getCategoryUsage(
  id: string
): Promise<{ products: number; banners: number }> {
  const supabase = await createClient();
  const [{ count: products }, { count: banners }] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }).eq("category_id", id),
    supabase.from("banners").select("id", { count: "exact", head: true }).eq("category_id", id),
  ]);
  return { products: products ?? 0, banners: banners ?? 0 };
}

export async function deleteCategory(id: string): Promise<CategoryResult> {
  const supabase = await createClient();

  // produtos ficam "sem categoria" (on delete set null);
  // banners de topo da categoria são removidos junto (on delete cascade)
  const { data, error } = await supabase
    .from("categories")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) return { ok: false, error: error.message };
  if (!data || data.length === 0) {
    return { ok: false, error: "Categoria não encontrada ou sem permissão para remover." };
  }

  revalidateCatalog();
  return { ok: true };
}
