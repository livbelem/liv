import { z } from "zod";

export const SIZE_OPTIONS = ["PP", "P", "M", "G", "GG", "XG"] as const;

export const colorSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome da cor"),
  // nome salvo no banco antes da edição; permite renomear sem perder estoque/histórico
  originalName: z.string().optional(),
  hex: z.string().min(1),
  photos: z.array(z.string()).default([]),
});

export const stockCellSchema = z.object({
  size: z.string().min(1),
  colorName: z.string().min(1),
  quantity: z.coerce.number().int().nonnegative(),
});

export const productSchema = z
  .object({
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
})
  .refine(
    (d) => new Set(d.colors.map((c) => c.name.toLowerCase())).size === d.colors.length,
    { message: "Há cores com o mesmo nome: cada cor precisa de um nome diferente.", path: ["colors"] }
  )
  .refine((d) => !d.compareAtPrice || d.compareAtPrice > d.basePrice, {
    message: "O preço antigo precisa ser maior que o preço atual (é ele que aparece riscado).",
    path: ["compareAtPrice"],
  });

export type ProductInput = z.infer<typeof productSchema>;
export type ColorInput = z.infer<typeof colorSchema>;
