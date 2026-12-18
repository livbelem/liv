import type { SupabaseClient } from "@supabase/supabase-js";
import { createPublicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import {
  DEFAULT_STORE_SETTINGS,
  settingsFromRow,
  type StoreSettings,
} from "@/lib/store-settings";
import type { Database } from "@/lib/database.types";

export interface StoreSettingsResult {
  settings: StoreSettings;
  /** false: a tabela ainda não existe (migração 0009 pendente) — usando os padrões */
  ready: boolean;
}

/**
 * Lê as condições de pagamento e frete. Sem a tabela (migração pendente) ou
 * sem Supabase configurado, devolve os valores padrão — a loja nunca quebra.
 */
export async function getStoreSettings(
  client?: SupabaseClient<Database>
): Promise<StoreSettingsResult> {
  if (!isSupabaseConfigured()) return { settings: DEFAULT_STORE_SETTINGS, ready: false };
  const supabase = client ?? createPublicClient();
  const { data, error } = await supabase
    .from("store_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) return { settings: DEFAULT_STORE_SETTINGS, ready: false };
  return { settings: settingsFromRow(data), ready: true };
}
