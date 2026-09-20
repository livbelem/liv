"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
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
import {
  stockEntrySchema,
  type StockEntryInput,
  type StockEntryFormValues,
} from "@/lib/validations/stock";
import { registerStockEntry } from "@/app/admin/(dashboard)/estoque/actions";

interface VariantOption {
  id: string;
  size: string;
  color_name: string;
  stock_quantity: number;
  product: { name: string } | null;
}

export function StockEntryForm({ variants }: { variants: VariantOption[] }) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<StockEntryFormValues, unknown, StockEntryInput>({
    resolver: zodResolver(stockEntrySchema),
    defaultValues: { variantId: "", type: "entrada", quantity: 1, note: "" },
  });

  async function onSubmit(values: StockEntryInput) {
    setSubmitting(true);
    const result = await registerStockEntry(values);
    if (!result.ok) {
      toast.error(result.error ?? "Não foi possível registrar a movimentação.");
      setSubmitting(false);
      return;
    }
    toast.success("Movimentação registrada.");
    router.push("/admin/estoque");
    router.refresh();
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="max-w-lg space-y-5 rounded-lg border border-border bg-background p-6"
      >
        <FormField
          control={form.control}
          name="variantId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Produto / variação</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {variants.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.product?.name} — {v.size}/{v.color_name} (atual: {v.stock_quantity})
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
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tipo de movimentação</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="entrada">Entrada manual</SelectItem>
                  <SelectItem value="saida">Saída manual</SelectItem>
                  <SelectItem value="ajuste">Ajuste (correção de inventário)</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="quantity"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Quantidade{" "}
                {form.watch("type") === "ajuste" && "(use negativo para reduzir)"}
              </FormLabel>
              <FormControl>
                <Input
                  type="number"
                  {...field}
                  value={(field.value as number | string | undefined) ?? ""}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="note"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Observação (opcional)</FormLabel>
              <FormControl>
                <Textarea rows={3} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? "Salvando..." : "Registrar movimentação"}
        </Button>
      </form>
    </Form>
  );
}
