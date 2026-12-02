import { z } from "zod";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data válida");

export const entrySchema = z.object({
  kind: z.enum(["receber", "pagar"]),
  description: z.string().min(2, "Informe uma descrição"),
  categoryId: z.string().uuid().optional().nullable(),
  amount: z.coerce.number().positive("Informe um valor maior que zero"),
  dueDate: isoDate,
  counterparty: z.string().optional(),
  notes: z.string().optional(),
  installments: z.coerce.number().int().min(1).max(60).default(1),
  paid: z.boolean().default(false),
});

export type EntryInput = z.infer<typeof entrySchema>;

export const entryUpdateSchema = z.object({
  description: z.string().min(2, "Informe uma descrição"),
  categoryId: z.string().uuid().optional().nullable(),
  amount: z.coerce.number().positive("Informe um valor maior que zero").optional(),
  dueDate: isoDate,
  counterparty: z.string().optional(),
  notes: z.string().optional(),
});

export type EntryUpdateInput = z.infer<typeof entryUpdateSchema>;
