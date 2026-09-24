"use client";

import Link from "next/link";
import { Minus, Plus, ShoppingBag, X } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { CartItemImage, CartItemVariant } from "./cart-item-image";
import { useCart, cartSubtotal } from "@/store/cart";
import { formatBRL } from "@/lib/format";

export function CartDrawer() {
  const { items, isOpen, close, setQuantity, removeItem } = useCart();
  const subtotal = cartSubtotal(items);

  return (
    <Sheet open={isOpen} onOpenChange={(open) => (open ? undefined : close())}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader className="border-b border-border">
          <SheetTitle className="font-heading text-xl">
            Sua sacola {items.length > 0 && `(${items.length})`}
          </SheetTitle>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <ShoppingBag className="size-10 text-muted-foreground" strokeWidth={1.25} />
            <p className="text-sm text-muted-foreground">
              Sua sacola está vazia.
            </p>
            <Button variant="secondary" onClick={close} asChild>
              <Link href="/produtos">Ver produtos</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-4">
              <ul className="space-y-5">
                {items.map((item) => (
                  <li key={item.variantId} className="flex gap-3">
                    <CartItemImage
                      image={item.image}
                      seed={item.productSlug}
                      alt={item.productName}
                      className="size-24"
                    />
                    <div className="flex flex-1 flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium leading-tight">
                            {item.productName}
                          </p>
                          <CartItemVariant
                            size={item.size}
                            colorName={item.colorName}
                            colorHex={item.colorHex}
                          />
                        </div>
                        <button
                          onClick={() => removeItem(item.variantId)}
                          className="text-muted-foreground hover:text-foreground"
                          aria-label="Remover item"
                        >
                          <X className="size-4" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center rounded-md border border-border">
                          <button
                            className="flex size-7 items-center justify-center disabled:opacity-40"
                            onClick={() =>
                              setQuantity(item.variantId, item.quantity - 1)
                            }
                            disabled={item.quantity <= 1}
                            aria-label="Diminuir quantidade"
                          >
                            <Minus className="size-3" />
                          </button>
                          <span className="w-6 text-center text-sm">
                            {item.quantity}
                          </span>
                          <button
                            className="flex size-7 items-center justify-center disabled:opacity-40"
                            onClick={() =>
                              setQuantity(item.variantId, item.quantity + 1)
                            }
                            disabled={item.quantity >= item.stockQuantity}
                            aria-label="Aumentar quantidade"
                          >
                            <Plus className="size-3" />
                          </button>
                        </div>
                        <span className="text-sm font-medium">
                          {formatBRL(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <SheetFooter className="border-t border-border">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-medium">{formatBRL(subtotal)}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Frete calculado no checkout.
              </p>
              <Button size="lg" className="w-full" onClick={close} asChild>
                <Link href="/checkout">Finalizar compra</Link>
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
