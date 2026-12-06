import Link from "next/link";
import Image from "next/image";
import type { Banner, Category } from "@/lib/database.types";

/** Categorias em círculos com foto (banner "Foto do círculo da categoria"). */
export function CategoryCircles({ categories, tiles }: { categories: Category[]; tiles: Banner[] }) {
  if (categories.length === 0) return null;
  const imageByCategory = new Map(tiles.map((t) => [t.category_id, t.image_url]));

  return (
    <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-14">
      <h2 className="text-center font-heading text-2xl sm:text-3xl">Compre por categoria</h2>
      {/* celular: rola na horizontal · telas maiores: centralizado em linhas */}
      <div className="-mx-4 mt-6 flex snap-x gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-center sm:gap-6 sm:overflow-visible sm:px-0">
        {categories.map((c) => {
          const image = imageByCategory.get(c.id);
          return (
            <Link
              key={c.id}
              href={`/produtos?categoria=${c.slug}`}
              className="group flex w-20 shrink-0 snap-start flex-col items-center gap-2 sm:w-28"
            >
              <span className="relative block size-20 overflow-hidden rounded-full bg-[color:var(--liv-tan)] ring-1 ring-border transition group-hover:ring-2 group-hover:ring-[color:var(--liv-brown)] sm:size-28">
                {image ? (
                  <Image
                    src={image}
                    alt=""
                    fill
                    sizes="(min-width: 640px) 112px, 80px"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center font-heading text-2xl text-[color:var(--liv-brown)] sm:text-3xl">
                    {c.name.charAt(0)}
                  </span>
                )}
              </span>
              <span className="line-clamp-2 text-center text-xs font-medium sm:text-sm">{c.name}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
