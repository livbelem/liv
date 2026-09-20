import { z } from "zod";

export const SIZE_OPTIONS = ["PP", "P", "M", "G", "GG", "XG"] as const;

export const colorSchema = z.object({
  name: z.string().min(1, "Informe o nome da cor"),
  hex: z.string().min(1),
  photos: z.array(z.string()).default([]),
});

export const stockCellSchema = z.object({
  size: z.string().min(1),
  colorName: z.string().min(1),
  quantity: z.coerce.number().int().nonnegative(),
});

export const productSchema = z.object({
  name: z.string().min(2, "Informe o nome do produto"),
  slug: z
    .string()
    .min(2)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use apenas letras minúsculas, números e hífens"),
  description: z.string().optional(),
  categoryId: z.string().uuid().optional().nullable(),
  basePrice: z.coerce.number().positive("Informe um preço válido"),
  compareAtPrice: z.coerce.number().positive().optional().nullable(),
  status: z.enum(["active", "draft", "archived"]),
  lowStockThreshold: z.coerce.number().int().nonnegative().default(5),
  colors: z.array(colorSchema).min(1, "Adicione ao menos uma cor"),
  sizes: z.array(z.string()).min(1, "Selecione ao menos um tamanho"),
  stock: z.array(stockCellSchema),
});

export type ProductInput = z.infer<typeof productSchema>;
export type ColorInput = z.infer<typeof colorSchema>;
