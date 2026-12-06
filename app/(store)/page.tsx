import Link from "next/link";
import { Truck, RefreshCw, ShieldCheck, CreditCard } from "lucide-react";
import {
  getCachedCategoriesInStock,
  getCachedProducts,
  getCachedStoreBanners,
} from "@/lib/data/catalog-cache";
import { isOnOffer } from "@/lib/product-utils";
import { BannerCarousel } from "@/components/store/banner-carousel";
import { CategoryCircles } from "@/components/store/category-circles";
import { PromoGrid } from "@/components/store/promo-grid";
import { MiddleBanner } from "@/components/store/middle-banner";
import { ProductShelf } from "@/components/store/product-shelf";
import { Button } from "@/components/ui/button";

// página servida do cache e renovada a cada 60s (e na hora, quando o painel salva algo)
export const revalidate = 60;

const SHELF_SIZE = 12;

const BENEFITS = [
  { icon: Truck, title: "Frete grátis", desc: "Nas compras acima de R$ 299" },
  { icon: CreditCard, title: "Pix, cartão ou boleto", desc: "Pagamento via Mercado Pago" },
  { icon: RefreshCw, title: "Troca fácil", desc: "Em até 30 dias" },
  { icon: ShieldCheck, title: "Compra segura", desc: "Site protegido" },
];

export default async function HomePage() {
  const [categories, banners, products] = await Promise.all([
    getCachedCategoriesInStock(),
    getCachedStoreBanners(),
    getCachedProducts({}),
  ]);

  // produtos já vêm do mais novo para o mais antigo
  const newArrivals = products.slice(0, SHELF_SIZE);
  const offers = products.filter(isOnOffer).slice(0, SHELF_SIZE);

  return (
    <div className="pb-4">
      {banners.hero.length > 0 ? (
        <BannerCarousel banners={banners.hero} />
      ) : (
        <section className="relative overflow-hidden bg-[color:var(--liv-brown)]">
          <div className="mx-auto flex max-w-7xl flex-col items-start gap-5 px-4 py-20 sm:px-6 sm:py-28">
            <span className="text-xs font-medium tracking-[0.3em] text-[color:var(--liv-tan)]">
              NOVA COLEÇÃO
            </span>
            <h1 className="max-w-xl font-heading text-4xl leading-tight text-[color:var(--liv-cream)] sm:text-6xl">
              O básico que acompanha você.
            </h1>
            <Button
              size="lg"
              className="mt-2 bg-[color:var(--liv-cream)] text-[color:var(--liv-brown)] hover:bg-[color:var(--liv-cream)]/90"
              asChild
            >
              <Link href="/produtos">Ver coleção</Link>
            </Button>
          </div>
          <div
            className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/3 opacity-40 lg:block"
            style={{ background: "radial-gradient(circle at 70% 50%, var(--liv-wine), transparent 70%)" }}
          />
        </section>
      )}

      {/* faixa de benefícios: 2x2 no celular, 4 em linha a partir do tablet */}
      <section className="border-b border-border bg-muted/40">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-4 gap-y-5 px-4 py-6 sm:px-6 md:grid-cols-4">
          {BENEFITS.map((item) => (
            <div key={item.title} className="flex items-center gap-3">
              <item.icon className="size-6 shrink-0 text-[color:var(--liv-brown)]" strokeWidth={1.5} />
              <div className="min-w-0">
                <p className="text-xs font-medium sm:text-sm">{item.title}</p>
                <p className="text-[11px] text-muted-foreground sm:text-xs">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <CategoryCircles categories={categories} tiles={banners.category_tile} />

      <PromoGrid banners={banners.home_grid} />

      <ProductShelf title="Lançamentos" href="/produtos" products={newArrivals} />

      <MiddleBanner banner={banners.home_middle[0]} />

      <ProductShelf title="Ofertas" href="/produtos?ofertas=1" products={offers} />

      {products.length === 0 && (
        <p className="mx-auto max-w-7xl px-4 pt-12 text-sm text-muted-foreground sm:px-6">
          Nenhum produto cadastrado ainda. Adicione produtos pelo painel administrativo.
        </p>
      )}
    </div>
  );
}
