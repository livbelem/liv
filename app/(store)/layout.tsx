import { SiteHeader } from "@/components/store/site-header";
import { SiteFooter } from "@/components/store/site-footer";
import { CartDrawer } from "@/components/store/cart-drawer";
import { StoreSettingsProvider } from "@/components/store/store-settings-provider";
import { getCachedStoreSettings } from "@/lib/data/catalog-cache";

// toda a loja sai do cache e é renovada a cada 60s (o menu de categorias do
// topo aparece em todas as páginas); o painel renova na hora ao salvar algo
export const revalidate = 60;

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const settings = await getCachedStoreSettings();

  return (
    <StoreSettingsProvider settings={settings}>
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      <CartDrawer />
    </StoreSettingsProvider>
  );
}
