"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createManualOrder } from "@/app/admin/(dashboard)/pedidos/actions";
import { formatBRL } from "@/lib/format";
import { round2 } from "@/lib/store-settings";
import { MANUAL_PAYMENT_METHODS, type ManualPaymentMethod } from "@/lib/order-board";
import type { ManualOrderVariant } from "@/lib/data/orders";
import type { ManualOrderInput } from "@/lib/validations/manual-order";

interface Line {
  key: number;
  variantId: string;
  quantity: number;
  unitPrice: string;
}

const EMPTY_ADDRESS = {
  cep: "",
  street: "",
  number: "",
  complement: "",
  neighborhood: "",
  city: "",
  state: "",
};

const selectClass = "flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm";

function toNumber(value: string) {
  const n = Number(value.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export function ManualOrderDialog({
  open,
  onOpenChange,
  variants,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  variants: ManualOrderVariant[];
  onCreated: (orderId: string) => void;
}) {
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [pickup, setPickup] = useState(true);
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [lines, setLines] = useState<Line[]>([{ key: 1, variantId: "", quantity: 1, unitPrice: "" }]);
  const [shipping, setShipping] = useState("0");
  const [discount, setDiscount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<ManualPaymentMethod>("pix");
  const [paid, setPaid] = useState(true);
  const [statusAfterPaid, setStatusAfterPaid] =
    useState<ManualOrderInput["statusAfterPaid"]>("entregue");
  const [saving, setSaving] = useState(false);

  const variantById = useMemo(() => new Map(variants.map((v) => [v.id, v])), [variants]);

  const subtotal = round2(
    lines.reduce((s, l) => s + (l.variantId ? toNumber(l.unitPrice) * l.quantity : 0), 0)
  );
  const total = round2(Math.max(0, subtotal + toNumber(shipping) - toNumber(discount)));

  function reset() {
    setCustomerName("");
    setPhone("");
    setEmail("");
    setPickup(true);
    setAddress(EMPTY_ADDRESS);
    setLines([{ key: Date.now(), variantId: "", quantity: 1, unitPrice: "" }]);
    setShipping("0");
    setDiscount("0");
    setPaymentMethod("pix");
    setPaid(true);
    setStatusAfterPaid("entregue");
  }

  function updateLine(key: number, patch: Partial<Line>) {
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const items = lines
      .filter((l) => l.variantId)
      .map((l) => ({ variantId: l.variantId, quantity: l.quantity, unitPrice: toNumber(l.unitPrice) }));
    setSaving(true);
    const res = await createManualOrder({
      customerName,
      phone: phone.replace(/\D/g, ""),
      email: email.trim(),
      pickup,
      address,
      items,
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
    toast.success("Pedido manual criado.");
    reset();
    onOpenChange(false);
    onCreated(res.orderId);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle className="text-xl">Novo pedido manual</DialogTitle>
            <DialogDescription>
              Venda feita fora do site (WhatsApp, Instagram, loja). Se já foi paga, o estoque é baixado
              e a venda entra no financeiro.
            </DialogDescription>
          </DialogHeader>

          <section className="space-y-3">
            <h3 className="font-heading">Cliente</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-3">
                <Label htmlFor="mo-name">Nome</Label>
                <Input id="mo-name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mo-phone">Telefone (opcional)</Label>
                <Input
                  id="mo-phone"
                  inputMode="numeric"
                  placeholder="91999999999"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="mo-email">E-mail (opcional)</Label>
                <Input id="mo-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-heading">Produtos</h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setLines((ls) => [...ls, { key: Date.now(), variantId: "", quantity: 1, unitPrice: "" }])
                }
              >
                <Plus className="size-3.5" /> Adicionar produto
              </Button>
            </div>
            <div className="space-y-2">
              {lines.map((line) => {
                const v = variantById.get(line.variantId);
                return (
                  <div key={line.key} className="grid grid-cols-[1fr_70px_100px_32px] items-end gap-2">
                    <div className="space-y-1">
                      <select
                        value={line.variantId}
                        onChange={(e) => {
                          const nv = variantById.get(e.target.value);
                          updateLine(line.key, {
                            variantId: e.target.value,
                            unitPrice: nv ? String(nv.price) : "",
                          });
                        }}
                        className={selectClass}
                        aria-label="Produto"
                      >
                        <option value="">Escolha o produto…</option>
                        {variants.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label} · {formatBRL(opt.price)} · estoque {opt.stock}
                          </option>
                        ))}
                      </select>
                      {v && paid && line.quantity > v.stock && (
                        <p className="text-xs text-destructive">Estoque disponível: {v.stock}</p>
                      )}
                    </div>
                    <Input
                      type="number"
                      min={1}
                      max={99}
                      value={line.quantity}
                      onChange={(e) => updateLine(line.key, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                      aria-label="Quantidade"
                    />
                    <Input
                      inputMode="decimal"
                      value={line.unitPrice}
                      onChange={(e) => updateLine(line.key, { unitPrice: e.target.value })}
                      placeholder="Preço"
                      aria-label="Preço unitário"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={lines.length === 1}
                      onClick={() => setLines((ls) => ls.filter((l) => l.key !== line.key))}
                      aria-label="Remover produto"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="font-heading">Entrega</h3>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={pickup} onChange={(e) => setPickup(e.target.checked)} className="size-4" />
              Retirada na loja / entregue em mãos
            </label>
            {!pickup && (
              <div className="grid gap-3 sm:grid-cols-6">
                <Input placeholder="CEP" value={address.cep} onChange={(e) => setAddress({ ...address, cep: e.target.value })} className="sm:col-span-2" />
                <Input placeholder="Rua" value={address.street} onChange={(e) => setAddress({ ...address, street: e.target.value })} className="sm:col-span-4" required />
                <Input placeholder="Número" value={address.number} onChange={(e) => setAddress({ ...address, number: e.target.value })} className="sm:col-span-2" required />
                <Input placeholder="Complemento" value={address.complement} onChange={(e) => setAddress({ ...address, complement: e.target.value })} className="sm:col-span-4" />
                <Input placeholder="Bairro" value={address.neighborhood} onChange={(e) => setAddress({ ...address, neighborhood: e.target.value })} className="sm:col-span-2" />
                <Input placeholder="Cidade" value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} className="sm:col-span-3" />
                <Input placeholder="UF" maxLength={2} value={address.state} onChange={(e) => setAddress({ ...address, state: e.target.value })} />
              </div>
            )}
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="mo-ship">Frete (R$)</Label>
              <Input id="mo-ship" inputMode="decimal" value={shipping} onChange={(e) => setShipping(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mo-disc">Desconto (R$)</Label>
              <Input id="mo-disc" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="font-heading">Pagamento</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="mo-method">Forma de pagamento</Label>
                <select
                  id="mo-method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as ManualPaymentMethod)}
                  className={selectClass}
                >
                  {MANUAL_PAYMENT_METHODS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              {paid && (
                <div className="space-y-1.5">
                  <Label htmlFor="mo-status">Situação do pedido</Label>
                  <select
                    id="mo-status"
                    value={statusAfterPaid}
                    onChange={(e) => setStatusAfterPaid(e.target.value as ManualOrderInput["statusAfterPaid"])}
                    className={selectClass}
                  >
                    <option value="entregue">Entregue</option>
                    <option value="pago">Pago (a separar)</option>
                    <option value="em_preparacao">Em preparação</option>
                    <option value="enviado">Enviado</option>
                  </select>
                </div>
              )}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="size-4" />
              Pagamento já recebido
            </label>
            {!paid && (
              <p className="text-xs text-muted-foreground">
                O pedido entra em &quot;Aguardando pagamento&quot;. Quando receber, abra o pedido e use
                &quot;Registrar pagamento&quot;.
              </p>
            )}
          </section>

          <DialogFooter className="items-center sm:justify-between">
            <div className="text-sm">
              <span className="text-muted-foreground">Total: </span>
              <span className="text-base font-medium">{formatBRL(total)}</span>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Salvando..." : "Criar pedido"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
