"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { Category } from "@/lib/database.types";

export function MobileNav({ categories }: { categories: Category[] }) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          className="flex size-9 items-center justify-center rounded-full hover:bg-muted md:hidden"
          aria-label="Abrir menu"
        >
          <Menu className="size-5" strokeWidth={1.5} />
        </button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72">
        <SheetHeader className="border-b border-border">
          <SheetTitle className="font-heading text-lg tracking-wide">
            LIV <span className="font-sans text-xs tracking-[0.2em] text-muted-foreground">MODA CASUAL</span>
          </SheetTitle>
        </SheetHeader>
        <nav className="flex flex-col gap-1 px-4 py-2">
          <Link
            href="/produtos"
            onClick={() => setOpen(false)}
            className="rounded-md px-2 py-2.5 text-sm font-medium hover:bg-muted"
          >
            Novidades
          </Link>
          <Link
            href="/produtos?ofertas=1"
            onClick={() => setOpen(false)}
            className="rounded-md px-2 py-2.5 text-sm font-medium text-[color:var(--liv-wine)] hover:bg-muted"
          >
            Ofertas
          </Link>
          <p className="px-2 pb-1 pt-4 text-[11px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Categorias
          </p>
          {categories.map((c) => (
            <Link
              key={c.id}
              href={`/produtos?categoria=${c.slug}`}
              onClick={() => setOpen(false)}
              className="rounded-md px-2 py-2.5 text-sm hover:bg-muted"
            >
              {c.name}
            </Link>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
