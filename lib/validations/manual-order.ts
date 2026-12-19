import { z } from "zod";

export const manualOrderSchema = z.object({
  customerName: z.string().trim().min(2, "Informe o nome do cliente"),
  phone: z
    .string()
    .trim()
    .regex(/^\d{10,11}$/, "DDD + telefone, só números")
    .or(z.literal("")),
  email: z.email("E-mail inválido").or(z.literal("")),
  pickup: z.boolean(),
  address: z.object({
    cep: z.string().trim(),
    street: z.string().trim(),
    number: z.string().trim(),
    complement: z.string().trim(),
    neighborhood: z.string().trim(),
    city: z.string().trim(),
    state: z.string().trim().max(2),
  }),
  items: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        quantity: z.number().int().min(1).max(99),
        unitPrice: z.number().min(0).max(100000),
      })
    )
    .min(1, "Adicione pelo menos um produto"),
  shippingCost: z.number().min(0).max(10000),
  discount: z.number().min(0).max(100000),
  paymentMethod: z.enum(["pix", "dinheiro", "cartao", "link", "outro"]),
  paid: z.boolean(),
  /** status depois de pago (pedido de balcão já sai entregue) */
  statusAfterPaid: z.enum(["pago", "em_preparacao", "enviado", "entregue"]),
});

export type ManualOrderInput = z.infer<typeof manualOrderSchema>;
