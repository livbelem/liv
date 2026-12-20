"use client";

/* eslint-disable @next/next/no-img-element */
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ImageOff, Minus, Plus, Search, ShoppingCart, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { createManualOrder } from "@/app/admin/(dashboard)/pedidos/actions";
import { formatBRL } from "@/lib/format";
import { round2 } from "@/lib/store-settings";
import { cn } from "@/lib/utils";
import { MANUAL_PAYMENT_METHODS, type ManualPaymentMethod } from "@/lib/order-board";
import type { PosProduct, PosVariant } from "@/lib/data/orders";
import type { ManualOrderInput } from "@/lib/validations/manual-order";
import { DEFAULT_CITY, DELIVERY_CITIES, DELIVERY_STATE, PHONE_EXAMPLE } from "@/lib/delivery-area";

interface CartLine {
  variantId: string;
  productName: string;
  size: string;
  color: string;
  image: string | null;
  stock: number;
  quantity: number;
  unitPrice: string;
}

const EMPTY_ADDRESS = {
  cep: "",
  street: "",
  number: "",
  complement: "",
  neighborhood: "",
  city: DEFAULT_CITY as string,
  state: DELIVERY_STATE as string,
};

const selectClass = "flex h-9 w-full rounded-md border border-input bg-background px-3 text-base md:text-sm";

function toNumber(value: string) {
  const n = Number(value.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

function imageFor(product: PosProduct, color?: string) {
  return (color && product.colorImages[color]) || product.image;
}

function Thumb({ src, alt, className }: { src: string | null; alt: string; className?: string }) {
  return src ? (
    <img src={src} alt={alt} loading="lazy" className={cn("object-cover", className)} />
  ) : (
    <div className={cn("flex items-center justify-center bg-muted text-muted-foreground", className)}>
      <ImageOff className="size-5" />
    </div>
  );
}

export function ManualOrderDialog({
  open,
  onOpenChange,
  products,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: PosProduct[];
  onCreated: (orderId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [picking, setPicking] = useState<PosProduct | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [pickup, setPickup] = useState(true);
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [shipping, setShipping] = useState("0");
  const [discount, setDiscount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<ManualPaymentMethod>("pix");
  const [paid, setPaid] = useState(true);
  const [statusAfterPaid, setStatusAfterPaid] =
    useState<ManualOrderInput["statusAfterPaid"]>("entregue");
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? products.filter((p) => p.name.toLowerCase().includes(q)) : products;
  }, [products, query]);

  const subtotal = round2(cart.reduce((s, l) => s + toNumber(l.unitPrice) * l.quantity, 0));
  const total = round2(Math.max(0, subtotal + toNumber(shipping) - toNumber(discount)));
  const itemsCount = cart.reduce((s, l) => s + l.quantity, 0);

  function reset() {
    setQuery("");
    setPicking(null);
    setCart([]);
    setCustomerName("");
    setPhone("");
    setEmail("");
    setPickup(true);
    setAddress(EMPTY_ADDRESS);
    setShipping("0");
    setDiscount("0");
    setPaymentMethod("pix");
    setPaid(true);
    setStatusAfterPaid("entregue");
  }

  function addToCart(product: PosProduct, variant: PosVariant, quantity = 1) {
    setCart((lines) => {
      const existing = lines.find((l) => l.variantId === variant.id);
      if (existing) {
        return lines.map((l) =>
          l.variantId === variant.id ? { ...l, quantity: Math.min(99, l.quantity + quantity) } : l
        );
      }
      return [
        ...lines,
        {
          variantId: variant.id,
          productName: product.name,
          size: variant.size,
          color: variant.color,
          image: imageFor(product, variant.color),
          stock: variant.stock,
          quantity,
          unitPrice: String(variant.price),
        },
      ];
    });
    toast.success(`${product.name} (${variant.size}/${variant.color}) adicionado.`);
  }

  function onProductClick(product: PosProduct) {
    const available = product.variants.filter((v) => v.stock > 0);
    if (product.variants.length === 1) {
      addToCart(product, product.variants[0]);
    } else if (available.length === 1 && paid) {
      addToCart(product, available[0]);
    } else {
      setPicking(product);
    }
  }

  function updateLine(variantId: string, patch: Partial<CartLine>) {
    setCart((lines) => lines.map((l) => (l.variantId === variantId ? { ...l, ...patch } : l)));
  }

  async function submit() {
    if (cart.length === 0) {
      toast.error("Adicione pelo menos um produto.");
      return;
    }
    if (!customerName.trim()) {
      toast.error("Informe o nome do cliente.");
      return;
    }
    setSaving(true);
    const res = await createManualOrder({
      customerName,
      phone: phone.replace(/\D/g, ""),
      email: email.trim(),
      pickup,
      address,
      items: cart.map((l) => ({
        variantId: l.variantId,
        quantity: l.quantity,
        unitPrice: toNumber(l.unitPrice),
      })),
      shippingCost: toNumber(shipping),
      discount: toNumber(discount),
      paymentMethod,
      paid,
      statusAfterPaid,
    });
    setSaving(false);
    if (!res.ok || !res.orderId) {
      toast.error(res.error ?? "Não foi possível criar o pedido.");
      return;
    }
    toast.success("Venda registrada.");
    reset();
    onOpenChange(false);
    onCreated(res.orderId);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[100dvh] w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none p-0 sm:h-[92vh] sm:w-[96vw] sm:max-w-[1280px] sm:rounded-xl"
      >
        <header className="flex items-center justify-between border-b border-border px-5 py-3">
          <div>
            <DialogTitle className="text-lg">Novo pedido manual</DialogTitle>
            <DialogDescription className="text-xs">
              Venda feita fora do site (WhatsApp, Instagram, loja).
            </DialogDescription>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={() => onOpenChange(false)} aria-label="Fechar">
            <X className="size-4" />
          </Button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto md:grid md:grid-cols-[1fr_400px] md:overflow-hidden">
          {/* catálogo */}
          <section className="relative flex flex-col border-b border-border bg-muted/30 md:min-h-0 md:border-r md:border-b-0">
            <div className="border-b border-border p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar produto"
                  className="h-10 bg-background pl-9"
                />
              </div>
            </div>
            <div className="max-h-[55vh] overflow-y-auto p-3 md:max-h-none md:min-h-0 md:flex-1">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {filtered.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onProductClick(p)}
                    className={cn(
                      "group overflow-hidden rounded-lg border border-border bg-background text-left transition hover:border-[color:var(--liv-brown)]/50 hover:shadow-sm",
                      p.stock === 0 && "opacity-60"
                    )}
                  >
                    <Thumb src={p.image} alt={p.name} className="aspect-square w-full" />
                    <div className="space-y-0.5 p-2.5">
                      <p className="line-clamp-2 text-sm leading-tight font-medium">{p.name}</p>
                      <p className="text-sm text-[color:var(--liv-brown)]">{formatBRL(p.minPrice)}</p>
                      <p className={cn("text-[11px]", p.stock === 0 ? "text-destructive" : "text-muted-foreground")}>
                        {p.stock === 0 ? "Sem estoque" : `${p.stock} em estoque`}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
              {filtered.length === 0 && (
                <p className="py-16 text-center text-sm text-muted-foreground">Nenhum produto encontrado.</p>
              )}
            </div>

            {picking && (
              <VariantPicker
                product={picking}
                requireStock={paid}
                onClose={() => setPicking(null)}
                onAdd={(variant, qty) => {
                  addToCart(picking, variant, qty);
                  setPicking(null);
                }}
              />
            )}
          </section>

          {/* venda */}
          <section className="flex flex-col bg-background md:min-h-0">
            <div className="space-y-5 p-4 md:min-h-0 md:flex-1 md:overflow-y-auto">
              <div>
                <h3 className="mb-2 flex items-center gap-2 font-heading">
                  <ShoppingCart className="size-4" /> Carrinho
                  {itemsCount > 0 && (
                    <span className="rounded-full bg-[color:var(--liv-brown)] px-2 text-xs text-[color:var(--liv-cream)]">
                      {itemsCount}
                    </span>
                  )}
                </h3>
                {cart.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border py-6 text-center text-sm text-muted-foreground">
                    Clique nos produtos para adicionar
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {cart.map((l) => (
                      <li key={l.variantId} className="flex gap-3 rounded-lg border border-border p-2">
                        <Thumb src={l.image} alt={l.productName} className="size-14 shrink-0 rounded-md" />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">{l.productName}</p>
                              <p className="text-xs text-muted-foreground">
                                {l.size} · {l.color}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setCart((c) => c.filter((x) => x.variantId !== l.variantId))}
                              className="text-muted-foreground hover:text-destructive"
                              aria-label="Remover"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="flex items-center rounded-md border border-border">
                              <button
                                type="button"
                                className="px-2 py-1"
                                onClick={() => updateLine(l.variantId, { quantity: Math.max(1, l.quantity - 1) })}
                                aria-label="Diminuir"
                              >
                                <Minus className="size-3" />
                              </button>
                              <span className="w-6 text-center text-sm tabular-nums">{l.quantity}</span>
                              <button
                                type="button"
                                className="px-2 py-1"
                                onClick={() => updateLine(l.variantId, { quantity: Math.min(99, l.quantity + 1) })}
                                aria-label="Aumentar"
                              >
                                <Plus className="size-3" />
                              </button>
                            </div>
                            <span className="text-xs text-muted-foreground">R$</span>
                            <Input
                              inputMode="decimal"
                              value={l.unitPrice}
                              onChange={(e) => updateLine(l.variantId, { unitPrice: e.target.value })}
                              className="h-8 w-20 px-2 text-base md:h-7 md:text-sm"
                              aria-label="Preço unitário"
                            />
                            <span className="ml-auto text-sm font-medium tabular-nums">
                              {formatBRL(toNumber(l.unitPrice) * l.quantity)}
                            </span>
                          </div>
                          {paid && l.quantity > l.stock && (
                            <p className="text-xs text-destructive">Estoque disponível: {l.stock}</p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="font-heading">Cliente</h3>
                <Input placeholder="Nome do cliente *" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
                <div className="grid grid-cols-2 gap-2">
                  <Input inputMode="numeric" placeholder={`Telefone (${PHONE_EXAMPLE})`} value={phone} onChange={(e) => setPhone(e.target.value)} />
                  <Input type="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-heading">Entrega</h3>
                <div className="grid grid-cols-2 gap-2">
                  <ChoiceChip active={pickup} onClick={() => setPickup(true)}>Retirada / em mãos</ChoiceChip>
                  <ChoiceChip active={!pickup} onClick={() => setPickup(false)}>Entregar</ChoiceChip>
                </div>
                {!pickup && (
                  <div className="grid grid-cols-6 gap-2">
                    <Input placeholder="66000-000" value={address.cep} onChange={(e) => setAddress({ ...address, cep: e.target.value })} className="col-span-2" />
                    <Input placeholder="Rua" value={address.street} onChange={(e) => setAddress({ ...address, street: e.target.value })} className="col-span-4" />
                    <Input placeholder="Nº" value={address.number} onChange={(e) => setAddress({ ...address, number: e.target.value })} className="col-span-2" />
                    <Input placeholder="Complemento" value={address.complement} onChange={(e) => setAddress({ ...address, complement: e.target.value })} className="col-span-4" />
                    <Input placeholder="Bairro" value={address.neighborhood} onChange={(e) => setAddress({ ...address, neighborhood: e.target.value })} className="col-span-3" />
                    <select
                      value={address.city}
                      onChange={(e) => setAddress({ ...address, city: e.target.value })}
                      className={cn(selectClass, "col-span-2")}
                      aria-label="Cidade"
                    >
                      {DELIVERY_CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <Input value={address.state} readOnly aria-label="UF" className="bg-muted/40" />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-xs text-muted-foreground">
                    Frete (R$)
                    <Input inputMode="decimal" value={shipping} onChange={(e) => setShipping(e.target.value)} />
                  </label>
                  <label className="space-y-1 text-xs text-muted-foreground">
                    Desconto (R$)
                    <Input inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} />
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-heading">Pagamento</h3>
                <div className="grid grid-cols-3 gap-2">
                  {MANUAL_PAYMENT_METHODS.map((m) => (
                    <ChoiceChip key={m.value} active={paymentMethod === m.value} onClick={() => setPaymentMethod(m.value)}>
                      {m.label}
                    </ChoiceChip>
                  ))}
                </div>
                <label className="flex items-center gap-2 pt-1 text-sm">
                  <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="size-4" />
                  Pagamento já recebido
                </label>
                {paid ? (
                  <select
                    value={statusAfterPaid}
                    onChange={(e) => setStatusAfterPaid(e.target.value as ManualOrderInput["statusAfterPaid"])}
                    className={selectClass}
                    aria-label="Situação do pedido"
                  >
                    <option value="entregue">Entregue ao cliente</option>
                    <option value="pago">Pago (a separar)</option>
                    <option value="em_preparacao">Em preparação</option>
                    <option value="enviado">Enviado</option>
                  </select>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Entra em &quot;Aguardando pagamento&quot;. Ao receber, abra o pedido e use
                    &quot;Registrar pagamento&quot;.
                  </p>
                )}
              </div>
            </div>

            <footer className="sticky bottom-0 space-y-3 border-t border-border bg-muted p-4 md:static md:bg-muted/40">
              <div className="space-y-0.5 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span>{formatBRL(subtotal)}</span>
                </div>
                {toNumber(shipping) > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Frete</span>
                    <span>{formatBRL(toNumber(shipping))}</span>
                  </div>
                )}
                {toNumber(discount) > 0 && (
                  <div className="flex justify-between text-[color:var(--liv-wine)]">
                    <span>Desconto</span>
                    <span>-{formatBRL(toNumber(discount))}</span>
                  </div>
                )}
                <div className="flex justify-between pt-1 text-lg font-medium">
                  <span>Total</span>
                  <span>{formatBRL(total)}</span>
                </div>
              </div>
              <Button size="lg" className="h-11 w-full text-base" onClick={submit} disabled={saving || cart.length === 0}>
                {saving ? "Salvando..." : paid ? "Finalizar venda" : "Criar pedido"}
              </Button>
            </footer>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ChoiceChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-md border px-2 py-2 text-xs font-medium transition-colors",
        active
          ? "border-[color:var(--liv-brown)] bg-[color:var(--liv-brown)] text-[color:var(--liv-cream)]"
          : "border-border bg-background hover:border-foreground/30"
      )}
    >
      {children}
    </button>
  );
}

function VariantPicker({
  product,
  requireStock,
  onClose,
  onAdd,
}: {
  product: PosProduct;
  requireStock: boolean;
  onClose: () => void;
  onAdd: (variant: PosVariant, quantity: number) => void;
}) {
  const colors = Array.from(new Map(product.variants.map((v) => [v.color, v.colorHex])).entries());
  const firstAvailable = product.variants.find((v) => v.stock > 0) ?? product.variants[0];
  const [color, setColor] = useState(firstAvailable.color);
  const [size, setSize] = useState(firstAvailable.size);
  const [qty, setQty] = useState(1);

  const sizes = product.variants.filter((v) => v.color === color);
  const variant = sizes.find((v) => v.size === size) ?? null;
  const blocked = !variant || (requireStock && variant.stock < qty);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-4 md:absolute md:z-10" onClick={onClose}>
      <div
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-xl bg-background shadow-xl sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex gap-4 p-4">
          <Thumb src={imageFor(product, color)} alt={product.name} className="size-24 shrink-0 rounded-lg sm:size-32" />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-start justify-between gap-2">
              <p className="font-heading text-lg leading-tight">{product.name}</p>
              <button type="button" onClick={onClose} aria-label="Fechar" className="text-muted-foreground">
                <X className="size-4" />
              </button>
            </div>
            <p className="text-[color:var(--liv-brown)]">{formatBRL(variant?.price ?? product.minPrice)}</p>
            {variant && (
              <p className={cn("text-xs", variant.stock === 0 ? "text-destructive" : "text-muted-foreground")}>
                {variant.stock === 0 ? "Sem estoque" : `${variant.stock} em estoque`}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-4 border-t border-border p-4">
          <div className="space-y-2">
            <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Cor</p>
            <div className="flex flex-wrap gap-2">
              {colors.map(([name, hex]) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    setColor(name);
                    const s = product.variants.find((v) => v.color === name && v.size === size);
                    if (!s) setSize(product.variants.find((v) => v.color === name)?.size ?? size);
                  }}
                  className={cn(
                    "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm",
                    color === name ? "border-[color:var(--liv-brown)] bg-[color:var(--liv-cream)]" : "border-border"
                  )}
                >
                  {hex && <span className="size-3.5 rounded-full border border-black/10" style={{ background: hex }} />}
                  {name}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Tamanho</p>
            <div className="flex flex-wrap gap-2">
              {sizes.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  disabled={requireStock && v.stock === 0}
                  onClick={() => setSize(v.size)}
                  className={cn(
                    "min-w-12 rounded-md border px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-40 disabled:line-through",
                    size === v.size
                      ? "border-[color:var(--liv-brown)] bg-[color:var(--liv-brown)] text-[color:var(--liv-cream)]"
                      : "border-border"
                  )}
                >
                  {v.size}
                  <span className="ml-1 text-[10px] opacity-70">({v.stock})</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center rounded-md border border-border">
              <button type="button" className="px-3 py-2" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Diminuir">
                <Minus className="size-3.5" />
              </button>
              <span className="w-8 text-center tabular-nums">{qty}</span>
              <button type="button" className="px-3 py-2" onClick={() => setQty((q) => Math.min(99, q + 1))} aria-label="Aumentar">
                <Plus className="size-3.5" />
              </button>
            </div>
            <Button className="h-10 flex-1" disabled={blocked} onClick={() => variant && onAdd(variant, qty)}>
              <Plus className="size-4" /> Adicionar ao carrinho
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
