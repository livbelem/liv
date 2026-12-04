import { z } from "zod";
import { MAX_SIZE_LENGTH, normalizeSize, sizeKey } from "@/lib/sizes";

// tamanho livre (PP, 38, Único, G1...), sempre padronizado do mesmo jeito
const sizeSchema = z
  .string()
  .transform(normalizeSize)
  .pipe(z.string().min(1, "Informe o tamanho").max(MAX_SIZE_LENGTH, "Tamanho muito longo"));

export const colorSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome da cor"),
  // nome salvo no banco antes da edição; permite renomear sem perder estoque/histórico
  originalName: z.string().optional(),
  hex: z.string().min(1),
  photos: z.array(z.string()).default([]),
});

export const stockCellSchema = z.object({
  size: sizeSchema,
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
  sizes: z.array(sizeSchema).min(1, "Selecione ao menos um tamanho"),
  stock: z.array(stockCellSchema),
})
  .refine(
    (d) => new Set(d.colors.map((c) => c.name.toLowerCase())).size === d.colors.length,
    { message: "Há cores com o mesmo nome: cada cor precisa de um nome diferente.", path: ["colors"] }
  )
  .refine((d) => new Set(d.sizes.map(sizeKey)).size === d.sizes.length, {
    message: "Há tamanhos repetidos: cada tamanho só pode aparecer uma vez.",
    path: ["sizes"],
  })
  .refine((d) => !d.compareAtPrice || d.compareAtPrice > d.basePrice, {
    message: "O preço antigo precisa ser maior que o preço atual (é ele que aparece riscado).",
    path: ["compareAtPrice"],
  });

export type ProductInput = z.infer<typeof productSchema>;
export type ColorInput = z.infer<typeof colorSchema>;
