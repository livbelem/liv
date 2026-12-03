import Link from "next/link";
import { Truck, RefreshCw, ShieldCheck } from "lucide-react";
import { getCategories, getFeaturedProducts } from "@/lib/data/products";
import { getHomeBanners } from "@/lib/data/banners";
import { ProductCard } from "@/components/store/product-card";
import { ImagePlaceholder } from "@/components/store/image-placeholder";
import { BannerCarousel } from "@/components/store/banner-carousel";
import { Button } from "@/components/ui/button";

// página servida do cache e renovada a cada 60s (e na hora, quando o painel salva algo)
export const revalidate = 60;

export default async function HomePage() {
  const [categories, products, banners] = await Promise.all([
    getCategories(),
    getFeaturedProducts(8),
    getHomeBanners(),
  ]);

  return (
    <div>
      {banners.length > 0 ? (
        <BannerCarousel banners={banners} />
      ) : (
        <section className="relative overflow-hidden bg-[color:var(--liv-brown)]">
          <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-4 py-24 sm:px-6 sm:py-32">
            <span className="text-xs font-medium tracking-[0.3em] text-[color:var(--liv-tan)]">
              NOVA COLEÇÃO
            </span>
            <h1 className="max-w-xl font-heading text-4xl leading-tight text-[color:var(--liv-cream)] sm:text-6xl">
              O básico que acompanha você.
            </h1>
            <p className="max-w-md text-[color:var(--liv-tan)]">
              Peças essenciais para o dia a dia, com caimento certo e conforto
              de verdade — em todos os tamanhos e cores.
            </p>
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
            style={{
              background:
                "radial-gradient(circle at 70% 50%, var(--liv-wine), transparent 70%)",
            }}
          />
        </section>
      )}

      {/* Value props */}
      <section className="border-b border-border bg-muted/40">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-8 sm:grid-cols-3 sm:px-6">
          {[
            { icon: Truck, title: "Frete grátis", desc: "Acima de R$ 299" },
            { icon: RefreshCw, title: "Troca fácil", desc: "Até 30 dias" },
            {
              icon: ShieldCheck,
              title: "Pagamento seguro",
              desc: "Pix, cartão ou boleto via Mercado Pago",
            },
          ].map((item) => (
            <div key={item.title} className="flex items-center gap-3">
              <item.icon className="size-6 shrink-0 text-[color:var(--liv-brown)]" strokeWidth={1.5} />
              <div>
                <p className="text-sm font-medium">{item.title}</p>
                <p className="text-xs text-muted-foreground">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 className="font-heading text-2xl">Categorias</h2>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
            {categories.map((c) => (
              <Link
                key={c.id}
                href={`/produtos?categoria=${c.slug}`}
                className="group relative aspect-[4/5] overflow-hidden rounded-lg"
              >
                <ImagePlaceholder
                  seed={c.slug}
                  className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/50 to-transparent p-3">
                  <span className="text-sm font-medium text-white">
                    {c.name}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured products */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex items-baseline justify-between">
          <h2 className="font-heading text-2xl">Destaques</h2>
          <Link
            href="/produtos"
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Ver tudo
          </Link>
        </div>

        {products.length === 0 ? (
          <p className="mt-8 text-sm text-muted-foreground">
            Nenhum produto cadastrado ainda. Adicione produtos pelo painel
            administrativo.
          </p>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
