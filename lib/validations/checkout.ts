import { z } from "zod";

/** Confere os dígitos verificadores do CPF (aceita com ou sem pontuação). */
export function isValidCpf(value: string): boolean {
  const cpf = value.replace(/\D/g, "");
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const digit = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
}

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
  cpf: z
    .string()
    .refine(isValidCpf, "CPF inválido")
    .transform((v) => v.replace(/\D/g, "")),
  address: shippingAddressSchema,
  /** pix: com desconto, só Pix · cartao: cartão ou boleto, parcelado conforme o valor */
  paymentOption: z.enum(["pix", "cartao"], { error: "Escolha a forma de pagamento" }),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
