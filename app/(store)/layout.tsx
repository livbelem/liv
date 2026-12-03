import { SiteHeader } from "@/components/store/site-header";
import { SiteFooter } from "@/components/store/site-footer";
import { CartDrawer } from "@/components/store/cart-drawer";

// toda a loja sai do cache e é renovada a cada 60s (o menu de categorias do
// topo aparece em todas as páginas); o painel renova na hora ao salvar algo
export const revalidate = 60;

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      <CartDrawer />
    </>
  );
}
