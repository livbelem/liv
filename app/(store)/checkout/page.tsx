"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useCart, useCartHydrated } from "@/store/cart";
import { formatBRL } from "@/lib/format";
import { orderTotals, round2 } from "@/lib/store-settings";
import { useStoreSettings } from "@/components/store/store-settings-provider";
import { formatPercent } from "@/components/store/payment-hints";
import { cn } from "@/lib/utils";
import { checkoutSchema, type CheckoutInput } from "@/lib/validations/checkout";
import { createOrder, getPixAvailability } from "./actions";
import {
  DEFAULT_CITY,
  DELIVERY_AREA_LABEL,
  DELIVERY_CITIES,
  DELIVERY_STATE,
  PHONE_EXAMPLE,
} from "@/lib/delivery-area";

export default function CheckoutPage() {
  const router = useRouter();
  const { items } = useCart();
  const hydrated = useCartHydrated();
  const settings = useStoreSettings();
  const [submitting, setSubmitting] = useState(false);
  // null enquanto consulta; false = conta do Mercado Pago sem Pix liberado
  const [pixAvailable, setPixAvailable] = useState<boolean | null>(null);

  const form = useForm<CheckoutInput>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      paymentOption: settings.pixDiscountPercent > 0 ? "pix" : "cartao",
      customerName: "",
      email: "",
      phone: "",
      cpf: "",
      address: {
        cep: "",
        street: "",
        number: "",
        complement: "",
        neighborhood: "",
        city: DEFAULT_CITY,
        state: DELIVERY_STATE,
      },
    },
  });

  // mesmas contas do servidor (lib/store-settings.ts): o que aparece aqui é o que será cobrado
  const option = useWatch({ control: form.control, name: "paymentOption" });
  const lines = items.map((i) => ({ unitPrice: i.unitPrice, quantity: i.quantity }));
  const pixTotals = orderTotals(lines, "pix", settings);
  const cardTotals = orderTotals(lines, "cartao", settings);
  const totals = option === "pix" ? pixTotals : cardTotals;
  const hasPixDiscount = settings.pixDiscountPercent > 0;
  const interest = settings.installmentsInterestFree ? " sem juros" : "";
  // fora da faixa, o cartão ainda parcela até o máximo, com os juros do cartão
  const extraInstallments =
    cardTotals.cardMaxInstallments > cardTotals.installments
      ? cardTotals.installments > 1
        ? ` · ou até ${cardTotals.cardMaxInstallments}x com juros`
        : ` ou em até ${cardTotals.cardMaxInstallments}x com juros`
      : "";

  const paymentChoices = [
    {
      value: "pix" as const,
      title: hasPixDiscount
        ? `Pix — ${formatPercent(settings.pixDiscountPercent)} de desconto`
        : "Pix",
      detail:
        pixAvailable === false
          ? "Indisponível no momento"
          : `${formatBRL(pixTotals.total)} à vista`,
      disabled: pixAvailable === false,
    },
    {
      value: "cartao" as const,
      disabled: false,
      title: "Cartão de crédito ou boleto",
      detail:
        cardTotals.installments > 1
          ? `${formatBRL(cardTotals.total)} em até ${cardTotals.installments}x de ${formatBRL(
              round2(cardTotals.total / cardTotals.installments)
            )}${interest}${extraInstallments}`
          : `${formatBRL(cardTotals.total)} à vista${extraInstallments}`,
    },
  ];

  useEffect(() => {
    let active = true;
    getPixAvailability()
      .then((available) => {
        if (!active) return;
        setPixAvailable(available);
        if (!available && form.getValues("paymentOption") === "pix") {
          form.setValue("paymentOption", "cartao");
        }
      })
      .catch(() => active && setPixAvailable(true));
    return () => {
      active = false;
    };
  }, [form]);

  useEffect(() => {
    // só depois de ler a sacola do navegador; antes disso ela parece vazia
    if (hydrated && items.length === 0) router.replace("/carrinho");
  }, [hydrated, items.length, router]);

  async function onSubmit(values: CheckoutInput) {
    setSubmitting(true);
    try {
      const result = await createOrder(
        values,
        items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }))
      );
      if (!result.ok || !result.orderId) {
        toast.error(result.error ?? "Não foi possível iniciar o pagamento.");
        setSubmitting(false);
        return;
      }
      // pagamento dentro do site (checkout próprio). A sacola só é limpa
      // quando o pagamento for confirmado.
      router.push(`/checkout/pagamento/${result.orderId}`);
    } catch {
      toast.error("Erro inesperado. Tente novamente.");
      setSubmitting(false);
    }
  }

  if (!hydrated) return <div className="min-h-[60vh]" aria-busy="true" />;
  if (items.length === 0) return null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="font-heading text-3xl">Finalizar compra</h1>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_320px]">
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-8"
          >
            <section className="space-y-4">
              <h2 className="font-heading text-lg">Seus dados</h2>
              <FormField
                control={form.control}
                name="customerName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome completo</FormLabel>
                    <FormControl>
                      <Input placeholder="Seu nome" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>E-mail</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="voce@email.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Telefone (DDD + número)</FormLabel>
                      <FormControl>
                        <Input inputMode="numeric" placeholder={PHONE_EXAMPLE} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="cpf"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>CPF</FormLabel>
                    <FormControl>
                      <Input inputMode="numeric" placeholder="000.000.000-00" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </section>

            <section className="space-y-4">
              <h2 className="font-heading text-lg">Endereço de entrega</h2>
              <p className="text-xs text-muted-foreground">
                Por enquanto entregamos em {DELIVERY_AREA_LABEL}.
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField
                  control={form.control}
                  name="address.cep"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>CEP</FormLabel>
                      <FormControl>
                        <Input inputMode="numeric" placeholder="66000-000" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="address.street"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Rua</FormLabel>
                      <FormControl>
                        <Input placeholder="Rua das Flores" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField
                  control={form.control}
                  name="address.number"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Número</FormLabel>
                      <FormControl>
                        <Input placeholder="123" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="address.complement"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Complemento (opcional)</FormLabel>
                      <FormControl>
                        <Input placeholder="Apto, bloco..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="address.neighborhood"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Bairro</FormLabel>
                      <FormControl>
                        <Input placeholder="Umarizal" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField
                  control={form.control}
                  name="address.city"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Cidade</FormLabel>
                      <FormControl>
                        <select
                          {...field}
                          className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-base md:text-sm"
                        >
                          {DELIVERY_CITIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="address.state"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>UF</FormLabel>
                      <FormControl>
                        <select
                          {...field}
                          className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-base md:text-sm"
                        >
                          <option value={DELIVERY_STATE}>{DELIVERY_STATE}</option>
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="font-heading text-lg">Forma de pagamento</h2>
              <FormField
                control={form.control}
                name="paymentOption"
                render={({ field }) => (
                  <FormItem>
                    <div role="radiogroup" aria-label="Forma de pagamento" className="grid gap-3 sm:grid-cols-2">
                      {paymentChoices.map((choice) => {
                        const selected = field.value === choice.value;
                        return (
                          <label
                            key={choice.value}
                            className={cn(
                              "flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors",
                              choice.disabled && "cursor-not-allowed opacity-50",
                              selected
                                ? "border-[color:var(--liv-brown)] bg-muted/40"
                                : "border-border hover:border-foreground/30"
                            )}
                          >
                            <input
                              type="radio"
                              name={field.name}
                              value={choice.value}
                              checked={selected}
                              disabled={choice.disabled}
                              onChange={() => field.onChange(choice.value)}
                              className="mt-1 size-4 accent-[color:var(--liv-brown)]"
                            />
                            <span className="space-y-0.5">
                              <span className="block text-sm font-medium">{choice.title}</span>
                              <span className="block text-xs text-muted-foreground">{choice.detail}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </section>

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? "Preparando pagamento..." : "Continuar para pagamento"}
            </Button>
          </form>
        </Form>

        <div className="h-fit space-y-4 rounded-lg border border-border p-6">
          <h2 className="font-heading text-lg">Resumo do pedido</h2>
          <ul className="space-y-2 text-sm">
            {items.map((item) => (
              <li key={item.variantId} className="flex justify-between gap-2">
                <span className="text-muted-foreground">
                  {item.quantity}x {item.productName} ({item.size}/{item.colorName})
                </span>
                <span className="shrink-0">{formatBRL(item.unitPrice * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="space-y-1 border-t border-border pt-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatBRL(totals.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Frete</span>
              <span>{totals.shipping === 0 ? "Grátis" : formatBRL(totals.shipping)}</span>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between text-[color:var(--liv-wine)]">
                <span>Desconto Pix ({formatPercent(settings.pixDiscountPercent)})</span>
                <span>-{formatBRL(totals.discount)}</span>
              </div>
            )}
            <div className="flex justify-between pt-1 text-base font-medium">
              <span>Total</span>
              <span>{formatBRL(totals.total)}</span>
            </div>
            {option === "cartao" && totals.installments > 1 && (
              <p className="text-right text-xs text-muted-foreground">
                ou {totals.installments}x de {formatBRL(round2(totals.total / totals.installments))}
                {interest}
              </p>
            )}
            {option === "cartao" && totals.cardMaxInstallments > totals.installments && (
              <p className="text-right text-xs text-muted-foreground">
                {totals.installments > 1 ? "ou até" : "ou em até"} {totals.cardMaxInstallments}x com
                juros do cartão
              </p>
            )}
          </div>
          {totals.shipping > 0 && (
            <p className="text-xs text-muted-foreground">
              Frete grátis a partir de {formatBRL(settings.freeShippingMin)} em produtos.
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            {option === "pix"
              ? "Na próxima etapa você recebe o QR Code Pix aqui mesmo, sem sair da loja."
              : "Na próxima etapa você paga com cartão ou boleto aqui mesmo, sem sair da loja."}
          </p>
        </div>
      </div>
    </div>
  );
}
