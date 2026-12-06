"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { revalidateStore } from "@/lib/revalidate-store";
import { PLACEMENT_INFO, placementOf, type BannerPlacement } from "@/lib/banner-placements";
import { bannerSchema, type BannerInput } from "@/lib/validations/banner";

export interface ActionResult {
  ok: boolean;
  error?: string;
  id?: string;
}

type SupabaseServer = Awaited<ReturnType<typeof createClient>>;

/** Erro de coluna inexistente: a migration 0008 ainda não rodou no Supabase. */
function friendlyError(message: string): string {
  if (/placement|mobile_image_url/.test(message) && /column|schema cache/i.test(message)) {
    return "Falta preparar o banco para os novos locais de banner: rode supabase/migrations/0008_banner_placements.sql no SQL Editor do Supabase.";
  }
  return message;
}

function toRow(data: BannerInput) {
  const info = PLACEMENT_INFO[data.placement];
  return {
    placement: data.placement,
    title: data.title,
    // faixa de avisos é só texto: a coluna image_url é obrigatória, então fica vazia
    image_url: info.needsImage ? data.imageUrl ?? "" : "",
    mobile_image_url: info.needsImage && data.mobileImageUrl ? data.mobileImageUrl : null,
    link_url: data.linkUrl || null,
    category_id: info.needsCategory ? data.categoryId ?? null : null,
    active: data.active,
  };
}

/** Banners do mesmo grupo de ordenação: mesmo local (e mesma categoria, se houver). */
async function siblings(
  supabase: SupabaseServer,
  placement: BannerPlacement,
  categoryId: string | null
) {
  const { data, error } = await supabase
    .from("banners")
    .select("*")
    .order("position", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).filter(
    (b) => placementOf(b) === placement && (b.category_id ?? null) === (categoryId ?? null)
  );
}

function revalidateBanners() {
  revalidatePath("/admin/banners");
  revalidateStore();
}

export async function createBanner(input: BannerInput): Promise<ActionResult> {
  const parsed = bannerSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const supabase = await createClient();
  const row = toRow(parsed.data);

  let position = 0;
  try {
    const group = await siblings(supabase, row.placement, row.category_id);
    position = group.reduce((max, b) => Math.max(max, b.position + 1), 0);
  } catch (err) {
    return { ok: false, error: friendlyError((err as Error).message) };
  }

  const { data, error } = await supabase
    .from("banners")
    .insert({ ...row, position })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: friendlyError(error?.message ?? "Não foi possível criar o banner.") };
  }

  revalidateBanners();
  return { ok: true, id: data.id };
}

export async function updateBanner(id: string, input: BannerInput): Promise<ActionResult> {
  const parsed = bannerSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const supabase = await createClient();
  const row = toRow(parsed.data);

  const { data: current } = await supabase.from("banners").select("*").eq("id", id).single();
  if (!current) return { ok: false, error: "Banner não encontrado." };

  // mudou de local: vai para o fim da fila do novo local
  const moved =
    placementOf(current) !== row.placement || (current.category_id ?? null) !== row.category_id;
  let position = current.position;
  if (moved) {
    try {
      const group = await siblings(supabase, row.placement, row.category_id);
      position = group.reduce((max, b) => Math.max(max, b.position + 1), 0);
    } catch (err) {
      return { ok: false, error: friendlyError((err as Error).message) };
    }
  }

  const { error } = await supabase
    .from("banners")
    .update({ ...row, position })
    .eq("id", id);

  if (error) return { ok: false, error: friendlyError(error.message) };

  revalidateBanners();
  return { ok: true, id };
}

export async function deleteBanner(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("banners").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidateBanners();
  return { ok: true };
}

export async function moveBanner(id: string, direction: "up" | "down"): Promise<ActionResult> {
  const supabase = await createClient();

  const { data: current } = await supabase.from("banners").select("*").eq("id", id).single();
  if (!current) return { ok: false, error: "Banner não encontrado." };

  let group;
  try {
    group = await siblings(supabase, placementOf(current), current.category_id);
  } catch (err) {
    return { ok: false, error: friendlyError((err as Error).message) };
  }

  const index = group.findIndex((b) => b.id === id);
  const neighbor = group[direction === "up" ? index - 1 : index + 1];
  if (index < 0 || !neighbor) return { ok: true };

  // posições iguais (dados antigos) não trocariam nada: usa o índice como posição
  const a = current.position === neighbor.position ? index : current.position;
  const b = current.position === neighbor.position ? index + (direction === "up" ? -1 : 1) : neighbor.position;

  await supabase.from("banners").update({ position: b }).eq("id", current.id);
  await supabase.from("banners").update({ position: a }).eq("id", neighbor.id);

  revalidateBanners();
  return { ok: true };
}
