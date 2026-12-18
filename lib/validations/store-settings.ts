import { z } from "zod";
import { MAX_INSTALLMENTS } from "@/lib/store-settings";

const money = (label: string) =>
  z
    .number({ error: `Informe ${label}` })
    .finite(`Informe ${label}`)
    .min(0, `${label[0].toUpperCase()}${label.slice(1)} não pode ser negativo`)
    .max(100000, `Valor alto demais em ${label}`);

export const storeSettingsSchema = z
  .object({
    freeShippingMin: money("o valor para frete grátis"),
    shippingCost: money("o valor do frete"),
    pixDiscountPercent: z
      .number({ error: "Informe o desconto do Pix" })
      .min(0, "O desconto do Pix não pode ser negativo")
      .max(50, "O desconto do Pix pode ser de no máximo 50%"),
    installmentRules: z
      .array(
        z.object({
          minAmount: money("o valor mínimo da faixa").refine((v) => v > 0, "O valor mínimo da faixa deve ser maior que zero"),
          installments: z
            .number()
            .int("Parcelas devem ser um número inteiro")
            .min(2, "Cada faixa precisa liberar pelo menos 2x")
            .max(MAX_INSTALLMENTS, `No máximo ${MAX_INSTALLMENTS}x`),
        })
      )
      .max(11, "Faixas demais"),
    installmentsInterestFree: z.boolean(),
    maxInstallments: z
      .number()
      .int("Parcelas devem ser um número inteiro")
      .min(1, "Use pelo menos 1x")
      .max(MAX_INSTALLMENTS, `No máximo ${MAX_INSTALLMENTS}x`),
  })
  .superRefine((data, ctx) => {
    // ordem crescente: compra maior nunca pode ter menos parcelas que uma menor
    const sorted = [...data.installmentRules].sort((a, b) => a.minAmount - b.minAmount);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].minAmount === sorted[i - 1].minAmount) {
        ctx.addIssue({ code: "custom", message: "Há duas faixas com o mesmo valor mínimo.", path: ["installmentRules"] });
        return;
      }
      if (sorted[i].installments <= sorted[i - 1].installments) {
        ctx.addIssue({
          code: "custom",
          message: "Faixas de valor maior precisam liberar mais parcelas que as de valor menor.",
          path: ["installmentRules"],
        });
        return;
      }
    }
  });

export type StoreSettingsInput = z.infer<typeof storeSettingsSchema>;
