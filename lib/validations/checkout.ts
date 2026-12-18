import { z } from "zod";

export const shippingAddressSchema = z.object({
  cep: z
    .string()
    .min(8, "CEP inválido")
    .max(9, "CEP inválido")
    .regex(/^\d{5}-?\d{3}$/, "CEP inválido"),
  street: z.string().min(2, "Informe a rua"),
  number: z.string().min(1, "Informe o número"),
  complement: z.string().optional(),
  neighborhood: z.string().min(2, "Informe o bairro"),
  city: z.string().min(2, "Informe a cidade"),
  state: z.string().length(2, "UF inválida"),
});

export const checkoutSchema = z.object({
  customerName: z.string().min(3, "Informe seu nome completo"),
  email: z.email("E-mail inválido"),
  phone: z
    .string()
    .min(10, "Telefone inválido")
    .regex(/^\d{10,11}$/, "Informe DDD + telefone, só números"),
  address: shippingAddressSchema,
  /** pix: com desconto, só Pix no Mercado Pago · cartao: cartão ou boleto, parcelado conforme o valor */
  paymentOption: z.enum(["pix", "cartao"], { error: "Escolha a forma de pagamento" }),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
