import { sortSizes } from "@/lib/sizes";

/*
 * Funções puras sobre produtos, seguras para o navegador (sem acesso ao banco).
 * Componentes de cliente devem importar daqui, não de lib/data/products.
 */

export function isOnOffer(p: { base_price: number; compare_at_price: number | null }) {
  return p.compare_at_price !== null && p.compare_at_price > p.base_price;
}

export function getAvailableSizes(variants: { size: string }[]): string[] {
  return sortSizes(Array.from(new Set(variants.map((v) => v.size))));
}

export function getAvailableColors(
  variants: { color_name: string; color_hex: string | null }[]
) {
  const map = new Map<string, string | null>();
  for (const v of variants) map.set(v.color_name, v.color_hex);
  return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
}
