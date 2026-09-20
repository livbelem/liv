"use client";

import { ShoppingBag } from "lucide-react";
import { useCart, cartCount } from "@/store/cart";

export function CartButton() {
  const { items, open } = useCart();
  const count = cartCount(items);

  return (
    <button
      onClick={open}
      className="relative flex size-9 items-center justify-center rounded-full hover:bg-muted"
      aria-label="Abrir sacola"
    >
      <ShoppingBag className="size-[18px]" strokeWidth={1.5} />
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-accent text-[10px] font-medium text-accent-foreground">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </button>
  );
}
