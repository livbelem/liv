import { z } from "zod";

export const stockEntrySchema = z.object({
  variantId: z.string().uuid("Selecione um produto"),
  type: z.enum(["entrada", "saida", "ajuste"]),
  quantity: z.coerce.number().int().refine((v) => v !== 0, "Informe uma quantidade"),
  note: z.string().optional(),
});

export type StockEntryInput = z.infer<typeof stockEntrySchema>;
export type StockEntryFormValues = z.input<typeof stockEntrySchema>;

export const purchaseItemSchema = z.object({
  variantId: z.string().uuid("Selecione um produto"),
  quantity: z.coerce.number().int().positive("Quantidade deve ser maior que zero"),
  unitCost: z.coerce.number().nonnegative("Informe o custo unitário"),
});

export const purchaseSchema = z.object({
  supplierId: z.string().uuid().optional().nullable(),
  notes: z.string().optional(),
  paymentDueDate: z.string().optional(),
  items: z.array(purchaseItemSchema).min(1, "Adicione ao menos um item"),
});

export type PurchaseInput = z.infer<typeof purchaseSchema>;
export type PurchaseFormValues = z.input<typeof purchaseSchema>;
