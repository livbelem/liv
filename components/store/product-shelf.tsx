"use client";

import { useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ProductWithRelations } from "@/lib/database.types";
import { ProductCard } from "./product-card";

/** Vitrine horizontal: arrasta no celular/tablet, setas no computador. */
export function ProductShelf({
  title,
  href,
  products,
}: {
  title: string;
  href: string;
  products: ProductWithRelations[];
}) {
  const scroller = useRef<HTMLDivElement>(null);
  if (products.length === 0) return null;

  function scroll(direction: 1 | -1) {
    const el = scroller.current;
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: "smooth" });
  }

  return (
    <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 sm:pt-16">
      <div className="flex items-end justify-between gap-4">
        <h2 className="font-heading text-2xl sm:text-3xl">{title}</h2>
        <div className="flex items-center gap-2">
          <Link href={href} className="text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Ver tudo
          </Link>
          <button
            onClick={() => scroll(-1)}
            aria-label={`Voltar ${title}`}
            className="hidden size-9 items-center justify-center rounded-full border border-border hover:bg-muted lg:flex"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            onClick={() => scroll(1)}
            aria-label={`Avançar ${title}`}
            className="hidden size-9 items-center justify-center rounded-full border border-border hover:bg-muted lg:flex"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      <div
        ref={scroller}
        className="-mx-4 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:gap-5 sm:px-0"
      >
        {products.map((p) => (
          // 2 por tela no celular, 3 no tablet, 4 no computador (com uma "ponta" aparecendo no celular)
          <div key={p.id} className="w-[44%] shrink-0 snap-start sm:w-[31%] lg:w-[calc(25%-15px)]">
            <ProductCard product={p} />
          </div>
        ))}
      </div>
    </section>
  );
}
