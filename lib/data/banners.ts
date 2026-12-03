import { createClient } from "@/lib/supabase/server";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import type { Banner } from "@/lib/database.types";

export async function getHomeBanners(): Promise<Banner[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("banners")
    .select("*")
    .is("category_id", null)
    .eq("active", true)
    .order("position", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function getCategoryBanner(categoryId: string): Promise<Banner | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("banners")
    .select("*")
    .eq("category_id", categoryId)
    .eq("active", true)
    .order("position", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data;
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
