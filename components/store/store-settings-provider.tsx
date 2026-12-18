"use client";

import { createContext, useContext } from "react";
import { DEFAULT_STORE_SETTINGS, type StoreSettings } from "@/lib/store-settings";

const StoreSettingsContext = createContext<StoreSettings>(DEFAULT_STORE_SETTINGS);

/** Leva as condições de pagamento/frete do servidor para os componentes do navegador. */
export function StoreSettingsProvider({
  settings,
  children,
}: {
  settings: StoreSettings;
  children: React.ReactNode;
}) {
  return <StoreSettingsContext.Provider value={settings}>{children}</StoreSettingsContext.Provider>;
}

export function useStoreSettings(): StoreSettings {
  return useContext(StoreSettingsContext);
}
