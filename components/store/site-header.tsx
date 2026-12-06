import Link from "next/link";
import { getCachedCategoriesInStock, getCachedStoreBanners } from "@/lib/data/catalog-cache";
import { MobileNav } from "./mobile-nav";
import { CartButton } from "./cart-button";
import { SearchForm } from "./search-form";
import { AnnouncementBar } from "./announcement-bar";

const DEFAULT_ANNOUNCEMENT = {
  id: "default",
  text: "Frete grátis nas compras acima de R$ 299 · Troca fácil em até 30 dias",
  link: null,
};

export async function SiteHeader() {
  const [categories, banners] = await Promise.all([
    getCachedCategoriesInStock(),
    getCachedStoreBanners(),
  ]);

  const announcements = banners.announcement.length
    ? banners.announcement.map((b) => ({ id: b.id, text: b.title, link: b.link_url }))
    : [DEFAULT_ANNOUNCEMENT];

  const navLink =
    "shrink-0 whitespace-nowrap py-3 text-sm font-medium text-foreground/75 transition-colors hover:text-foreground";

  return (
    <header className="sticky top-0 z-40 bg-background/95 shadow-[0_1px_0_var(--border)] backdrop-blur-sm supports-backdrop-filter:bg-background/85">
      <AnnouncementBar items={announcements} />

      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:gap-6 sm:px-6">
        <MobileNav categories={categories} />

        <Link href="/" className="flex shrink-0 items-baseline gap-2" aria-label="LIV Moda Casual — início">
          <span className="font-heading text-2xl leading-none tracking-wide sm:text-3xl">LIV</span>
          <span className="hidden text-[10px] font-medium tracking-[0.25em] text-muted-foreground sm:inline">
            MODA CASUAL
          </span>
        </Link>

        {/* tablet e computador: busca no meio do cabeçalho */}
        <SearchForm className="mx-auto hidden w-full max-w-xl md:block" />

        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <CartButton />
        </div>
      </div>

      {/* celular: busca em linha própria, largura total */}
      <div className="px-4 pb-3 md:hidden">
        <SearchForm />
      </div>

      {/* tablet e computador: menu de departamentos (rola na horizontal se não couber) */}
      <nav aria-label="Departamentos" className="hidden border-t border-border md:block">
        <div className="mx-auto flex max-w-7xl items-center gap-7 overflow-x-auto px-6 [scrollbar-width:none]">
          <Link href="/produtos" className={navLink}>
            Novidades
          </Link>
          <Link href="/produtos?ofertas=1" className={`${navLink} text-[color:var(--liv-wine)]`}>
            Ofertas
          </Link>
          {categories.map((c) => (
            <Link key={c.id} href={`/produtos?categoria=${c.slug}`} className={navLink}>
              {c.name}
            </Link>
          ))}
        </div>
      </nav>
    </header>
  );
}
