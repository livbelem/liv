import Link from "next/link";
import { getCachedCategories } from "@/lib/data/catalog-cache";
import { MobileNav } from "./mobile-nav";
import { CartButton } from "./cart-button";

export async function SiteHeader() {
  const categories = await getCachedCategories();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm supports-backdrop-filter:bg-background/80">
      <div className="bg-[color:var(--liv-brown)] px-4 py-1.5 text-center text-[11px] tracking-wide text-[color:var(--liv-cream)]">
        O básico que acompanha você. Frete grátis nas compras acima de R$ 299.
      </div>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <MobileNav categories={categories} />

        <Link href="/" className="flex items-baseline gap-2">
          <span className="font-heading text-2xl leading-none tracking-wide">
            LIV
          </span>
          <span className="hidden text-[10px] font-medium tracking-[0.25em] text-muted-foreground sm:inline">
            MODA CASUAL
          </span>
        </Link>

        <nav className="hidden flex-1 items-center justify-center gap-6 md:flex">
          <Link
            href="/produtos"
            className="text-sm font-medium text-foreground/80 hover:text-foreground"
          >
            Todos os produtos
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              href={`/produtos?categoria=${c.slug}`}
              className="text-sm font-medium text-foreground/80 hover:text-foreground"
            >
              {c.name}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <CartButton />
        </div>
      </div>
    </header>
  );
}
