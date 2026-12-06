import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import type { Banner } from "@/lib/database.types";

/** Banners secundários lado a lado: 2 por linha no celular/tablet, até 3 no computador. */
export function PromoGrid({ banners }: { banners: Banner[] }) {
  if (banners.length === 0) return null;
  const threeCols = banners.length % 3 === 0 || banners.length > 4;

  return (
    <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-14">
      <div className={cn("grid grid-cols-2 gap-3 sm:gap-5", threeCols && "lg:grid-cols-3")}>
        {banners.map((b, i) => {
          const card = (
            <div className="group relative aspect-[9/11] overflow-hidden rounded-lg bg-muted">
              <Image
                src={b.image_url}
                alt={b.title}
                fill
                sizes={threeCols ? "(min-width: 1024px) 33vw, 50vw" : "50vw"}
                className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
              />
            </div>
          );
          return (
            <div
              key={b.id}
              // número ímpar de banners em 2 colunas: o último ocupa a linha inteira no celular/tablet
              className={cn(
                banners.length % 2 === 1 && i === banners.length - 1 && "col-span-2 lg:col-span-1",
                banners.length % 2 === 1 && i === banners.length - 1 && !threeCols && "lg:col-span-2"
              )}
            >
              {b.link_url ? (
                <Link href={b.link_url} aria-label={b.title}>
                  {card}
                </Link>
              ) : (
                card
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
