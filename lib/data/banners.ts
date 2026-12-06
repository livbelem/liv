import { createClient } from "@/lib/supabase/server";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import type { Banner } from "@/lib/database.types";
import {
  BANNER_PLACEMENTS,
  PLACEMENT_INFO,
  placementOf,
  type BannerPlacement,
} from "@/lib/banner-placements";

export type StoreBanners = Record<BannerPlacement, Banner[]>;

function emptyStoreBanners(): StoreBanners {
  return Object.fromEntries(BANNER_PLACEMENTS.map((p) => [p, []])) as unknown as StoreBanners;
}

/**
 * Todos os banners ativos da vitrine, agrupados por local, numa consulta só.
 * Funciona antes da migration 0008 (sem coluna placement: placementOf decide).
 */
export async function getStoreBanners(): Promise<StoreBanners> {
  const groups = emptyStoreBanners();
  if (!isSupabaseConfigured()) return groups;
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("banners")
    .select("*")
    .eq("active", true)
    .order("position", { ascending: true });

  if (error) throw error;
  for (const banner of data ?? []) {
    const placement = placementOf(banner);
    // banner de imagem sem imagem (dado incompleto) não aparece na loja
    if (PLACEMENT_INFO[placement].needsImage && !banner.image_url) continue;
    groups[placement].push(banner);
  }
  return groups;
}

export async function getAllBanners(): Promise<Banner[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("banners")
    .select("*")
    .order("position", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function getBannerById(id: string): Promise<Banner | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("banners").select("*").eq("id", id).single();
  if (error) return null;
  return data;
}
