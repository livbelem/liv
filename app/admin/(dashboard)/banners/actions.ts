"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { bannerSchema, type BannerInput } from "@/lib/validations/banner";

export interface ActionResult {
  ok: boolean;
  error?: string;
  id?: string;
}

export async function createBanner(input: BannerInput): Promise<ActionResult> {
  const parsed = bannerSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const supabase = await createClient();

  let countQuery = supabase.from("banners").select("id", { count: "exact", head: true });
  countQuery = parsed.data.categoryId
    ? countQuery.eq("category_id", parsed.data.categoryId)
    : countQuery.is("category_id", null);
  const { count } = await countQuery;

  const { data, error } = await supabase
    .from("banners")
    .insert({
      title: parsed.data.title,
      image_url: parsed.data.imageUrl,
      link_url: parsed.data.linkUrl || null,
      category_id: parsed.data.categoryId || null,
      active: parsed.data.active,
      position: count ?? 0,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Não foi possível criar o banner." };
  }

  revalidatePath("/admin/banners");
  revalidatePath("/");
  revalidatePath("/produtos");
  return { ok: true, id: data.id };
}

export async function updateBanner(id: string, input: BannerInput): Promise<ActionResult> {
  const parsed = bannerSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("banners")
    .update({
      title: parsed.data.title,
      image_url: parsed.data.imageUrl,
      link_url: parsed.data.linkUrl || null,
      category_id: parsed.data.categoryId || null,
      active: parsed.data.active,
    })
    .eq("id", id);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/banners");
  revalidatePath("/");
  revalidatePath("/produtos");
  return { ok: true, id };
}

export async function deleteBanner(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("banners").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/banners");
  revalidatePath("/");
  revalidatePath("/produtos");
  return { ok: true };
}

export async function moveBanner(id: string, direction: "up" | "down"): Promise<ActionResult> {
  const supabase = await createClient();

  const { data: current } = await supabase
    .from("banners")
    .select("id, position, category_id")
    .eq("id", id)
    .single();

  if (!current) return { ok: false, error: "Banner não encontrado." };

  let neighborQuery = supabase.from("banners").select("id, position");
  neighborQuery = current.category_id
    ? neighborQuery.eq("category_id", current.category_id)
    : neighborQuery.is("category_id", null);

  neighborQuery =
    direction === "up"
      ? neighborQuery.lt("position", current.position).order("position", { ascending: false })
      : neighborQuery.gt("position", current.position).order("position", { ascending: true });

  const { data: neighbor } = await neighborQuery.limit(1).maybeSingle();
  if (!neighbor) return { ok: true };

  await supabase.from("banners").update({ position: neighbor.position }).eq("id", current.id);
  await supabase.from("banners").update({ position: current.position }).eq("id", neighbor.id);

  revalidatePath("/admin/banners");
  revalidatePath("/");
  return { ok: true };
}
