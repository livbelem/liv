"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { formatBRL } from "@/lib/format";
import {
  purchaseSchema,
  type PurchaseInput,
  type PurchaseFormValues,
} from "@/lib/validations/stock";
import { createPurchase } from "@/app/admin/(dashboard)/compras/actions";
import type { Supplier } from "@/lib/database.types";

interface VariantOption {
  id: string;
  size: string;
  color_name: string;
  product: { name: string } | null;
}

export function PurchaseForm({
  suppliers,
  variants,
}: {
  suppliers: Supplier[];
  variants: VariantOption[];
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<PurchaseFormValues, unknown, PurchaseInput>({
    resolver: zodResolver(purchaseSchema),
    defaultValues: {
      supplierId: null,
      notes: "",
      paymentDueDate: "",
      items: [{ variantId: "", quantity: 1, unitCost: 0 }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const items = form.watch("items");
  const total = items.reduce(
    (s, i) => s + (Number(i.quantity) || 0) * (Number(i.unitCost) || 0),
    0
  );

  async function onSubmit(values: PurchaseInput) {
    setSubmitting(true);
    const result = await createPurchase(values);
    if (!result.ok) {
      toast.error(result.error ?? "Não foi possível criar a compra.");
      setSubmitting(false);
      return;
    }
    toast.success("Compra registrada. Marque como recebida quando o estoque chegar.");
    router.push("/admin/compras");
    router.refresh();
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-background p-6 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="supplierId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Fornecedor</FormLabel>
                <Select value={field.value ?? undefined} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Selecione (opcional)" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {suppliers.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="paymentDueDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Vencimento do pagamento</FormLabel>
                <FormControl>
                  <Input type="date" {...field} value={field.value ?? ""} />
                </FormControl>
                <p className="text-xs text-muted-foreground">
                  A compra vira uma conta a pagar no Financeiro. Em branco = vence hoje.
                </p>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Observações</FormLabel>
                <FormControl>
                  <Textarea rows={1} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="rounded-lg border border-border bg-background p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-heading text-lg">Itens da compra</h2>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => append({ variantId: "", quantity: 1, unitCost: 0 })}
            >
              <Plus className="size-4" /> Item
            </Button>
          </div>

          <div className="mt-4 space-y-3">
            {fields.map((field, index) => (
              <div key={field.id} className="flex flex-wrap items-end gap-3">
                <div className="min-w-56 flex-1">
                  <FormField
                    control={form.control}
                    name={`items.${index}.variantId`}
                    render={({ field }) => (
                      <FormItem>
                        {index === 0 && <FormLabel>Produto / variação</FormLabel>}
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Selecione" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {variants.map((v) => (
                              <SelectItem key={v.id} value={v.id}>
                                {v.product?.name} — {v.size}/{v.color_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="w-24">
                  <FormField
                    control={form.control}
                    name={`items.${index}.quantity`}
                    render={({ field }) => (
                      <FormItem>
                        {index === 0 && <FormLabel>Qtd.</FormLabel>}
                        <FormControl>
                          <Input
                            type="number"
                            min="1"
                            {...field}
                            value={(field.value as number | string | undefined) ?? ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="w-32">
                  <FormField
                    control={form.control}
                    name={`items.${index}.unitCost`}
                    render={({ field }) => (
                      <FormItem>
                        {index === 0 && <FormLabel>Custo unit.</FormLabel>}
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            {...field}
                            value={(field.value as number | string | undefined) ?? ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => remove(index)}
                  className="mb-2 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-4 flex justify-end border-t border-border pt-4 text-sm font-medium">
            Total: {formatBRL(total)}
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancelar
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Salvando..." : "Registrar compra"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
