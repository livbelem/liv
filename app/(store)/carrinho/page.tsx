"use client";

import Link from "next/link";
import { Minus, Plus, X, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CartItemImage, CartItemVariant } from "@/components/store/cart-item-image";
import { useCart, useCartHydrated, cartSubtotal } from "@/store/cart";
import { formatBRL } from "@/lib/format";
import { FreeShippingProgress } from "@/components/store/free-shipping-progress";

export default function CartPage() {
  const { items, setQuantity, removeItem } = useCart();
  const hydrated = useCartHydrated();
  const subtotal = cartSubtotal(items);

  // evita mostrar "sacola vazia" por um instante antes de ler a sacola salva
  if (!hydrated) return <div className="min-h-[60vh]" aria-busy="true" />;

  if (items.length === 0) {
    return (
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-24 text-center sm:px-6">
        <ShoppingBag className="size-12 text-muted-foreground" strokeWidth={1.25} />
        <h1 className="font-heading text-2xl">Sua sacola está vazia</h1>
        <p className="text-sm text-muted-foreground">
          Explore nossos produtos e encontre o básico ideal para você.
        </p>
        <Button asChild>
          <Link href="/produtos">Ver produtos</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="font-heading text-3xl">Sua sacola</h1>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_320px]">
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <li key={item.variantId} className="flex gap-4 py-5">
              <CartItemImage
                image={item.image}
                seed={item.productSlug}
                alt={item.productName}
                className="size-24 sm:size-28"
              />
              <div className="flex flex-1 flex-col justify-between">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link
                      href={`/produtos/${item.productSlug}`}
                      className="text-sm font-medium hover:underline"
                    >
                      {item.productName}
                    </Link>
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
                      className="flex size-8 items-center justify-center disabled:opacity-40"
                      onClick={() => setQuantity(item.variantId, item.quantity - 1)}
                      disabled={item.quantity <= 1}
                      aria-label="Diminuir quantidade"
                    >
                      <Minus className="size-3.5" />
                    </button>
                    <span className="w-7 text-center text-sm">{item.quantity}</span>
                    <button
                      className="flex size-8 items-center justify-center disabled:opacity-40"
                      onClick={() => setQuantity(item.variantId, item.quantity + 1)}
                      disabled={item.quantity >= item.stockQuantity}
                      aria-label="Aumentar quantidade"
                    >
                      <Plus className="size-3.5" />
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

        <div className="h-fit rounded-lg border border-border p-6">
          <h2 className="font-heading text-lg">Resumo</h2>
          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="font-medium">{formatBRL(subtotal)}</span>
          </div>
          <FreeShippingProgress subtotal={subtotal} className="mt-3" />
          <p className="mt-3 text-xs text-muted-foreground">
            Desconto no Pix e parcelamento você escolhe no checkout.
          </p>
          <Button size="lg" className="mt-6 w-full" asChild>
            <Link href="/checkout">Finalizar compra</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
