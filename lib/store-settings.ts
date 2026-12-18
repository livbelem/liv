/*
 * Condições de pagamento e frete (Painel → Pagamentos). Funções puras, usadas
 * igualmente na vitrine (navegador) e no checkout (servidor), para o valor
 * mostrado ao cliente ser sempre o mesmo cobrado no Mercado Pago.
 */

export interface InstallmentRule {
  /** valor mínimo da compra (R$) para liberar estas parcelas */
  minAmount: number;
  installments: number;
}

export interface StoreSettings {
  freeShippingMin: number;
  shippingCost: number;
  pixDiscountPercent: number;
  /** ordenadas pelo valor mínimo; abaixo da primeira faixa é só à vista */
  installmentRules: InstallmentRule[];
  installmentsInterestFree: boolean;
}

export type PaymentOption = "pix" | "cartao";

/** Valores usados enquanto a migração 0009 não roda (os combinados com a loja). */
export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  freeShippingMin: 150,
  shippingCost: 24.9,
  pixDiscountPercent: 10,
  installmentRules: [
    { minAmount: 98, installments: 2 },
    { minAmount: 147, installments: 3 },
  ],
  installmentsInterestFree: true,
};

export const MAX_INSTALLMENTS = 12;

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Converte a linha do banco (snake_case, numeric pode vir como texto). */
export function settingsFromRow(row: {
  free_shipping_min: number | string;
  shipping_cost: number | string;
  pix_discount_percent: number | string;
  installment_rules: unknown;
  installments_interest_free: boolean;
}): StoreSettings {
  const rules = Array.isArray(row.installment_rules) ? row.installment_rules : [];
  return {
    freeShippingMin: Number(row.free_shipping_min),
    shippingCost: Number(row.shipping_cost),
    pixDiscountPercent: Number(row.pix_discount_percent),
    installmentRules: normalizeRules(
      rules.map((r: { min_amount?: unknown; installments?: unknown }) => ({
        minAmount: Number(r?.min_amount),
        installments: Number(r?.installments),
      }))
    ),
    installmentsInterestFree: row.installments_interest_free,
  };
}

export function rulesToRow(rules: InstallmentRule[]) {
  return normalizeRules(rules).map((r) => ({
    min_amount: r.minAmount,
    installments: r.installments,
  }));
}

/** Descarta faixas inválidas e ordena pelo valor mínimo. */
export function normalizeRules(rules: InstallmentRule[]): InstallmentRule[] {
  return rules
    .filter(
      (r) =>
        Number.isFinite(r.minAmount) &&
        r.minAmount >= 0 &&
        Number.isInteger(r.installments) &&
        r.installments >= 2 &&
        r.installments <= MAX_INSTALLMENTS
    )
    .sort((a, b) => a.minAmount - b.minAmount);
}

/** Frete do pedido: grátis a partir do mínimo (sobre o valor dos produtos). */
export function shippingFor(subtotal: number, s: StoreSettings): number {
  if (subtotal <= 0) return 0;
  return subtotal >= s.freeShippingMin ? 0 : round2(s.shippingCost);
}

/** Preço unitário com o desconto do Pix (arredondado em centavos). */
export function pixUnitPrice(unitPrice: number, s: StoreSettings): number {
  return round2(unitPrice * (1 - s.pixDiscountPercent / 100));
}

/**
 * Desconto do Pix em uma lista de itens. Calculado item a item, exatamente
 * como os preços vão para o Mercado Pago, para o total bater ao centavo.
 */
export function pixDiscountFor(
  items: { unitPrice: number; quantity: number }[],
  s: StoreSettings
): number {
  if (s.pixDiscountPercent <= 0) return 0;
  const full = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const discounted = items.reduce((sum, i) => sum + pixUnitPrice(i.unitPrice, s) * i.quantity, 0);
  return round2(full - discounted);
}

/** Máximo de parcelas liberado para um valor (1 = só à vista). */
export function maxInstallmentsFor(amount: number, s: StoreSettings): number {
  let max = 1;
  for (const rule of s.installmentRules) {
    if (amount >= rule.minAmount) max = Math.max(max, rule.installments);
  }
  return max;
}

/** Resumo de um pedido conforme a forma de pagamento escolhida. */
export function orderTotals(
  items: { unitPrice: number; quantity: number }[],
  option: PaymentOption,
  s: StoreSettings
) {
  const subtotal = round2(items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0));
  const shipping = shippingFor(subtotal, s);
  const discount = option === "pix" ? pixDiscountFor(items, s) : 0;
  const total = round2(subtotal - discount + shipping);
  // faixas de parcelas olham o valor dos produtos (igual à página do produto e ao frete grátis)
  const installments = option === "cartao" ? maxInstallmentsFor(subtotal, s) : 1;
  return { subtotal, shipping, discount, total, installments };
}

/** "3x de R$ 49,00 sem juros" (ou null se o valor só sai à vista). */
export function installmentLabel(
  amount: number,
  s: StoreSettings,
  formatBRL: (v: number) => string
): string | null {
  const n = maxInstallmentsFor(amount, s);
  if (n <= 1) return null;
  return `${n}x de ${formatBRL(round2(amount / n))}${s.installmentsInterestFree ? " sem juros" : ""}`;
}
