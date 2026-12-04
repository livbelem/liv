/**
 * Tamanhos: fonte única das opções, da padronização e da ordem de exibição.
 * O banco guarda o tamanho como texto livre (product_variants.size), então
 * qualquer tamanho é aceito; este módulo garante que o mesmo tamanho seja
 * sempre escrito do mesmo jeito ("único", "Unico" e "U" viram "Único") e que
 * apareça na mesma ordem no painel e na loja.
 */

export const SIZE_GROUPS = [
  { label: "Letras", sizes: ["PP", "P", "M", "G", "GG", "XG", "XGG"] },
  { label: "Plus size", sizes: ["G1", "G2", "G3", "G4"] },
  { label: "Numeração", sizes: ["34", "36", "38", "40", "42", "44", "46", "48", "50"] },
  { label: "Único", sizes: ["Único"] },
] as const;

export const ONE_SIZE = "Único";
export const MAX_SIZE_LENGTH = 12;

const LETTER_ORDER = ["PP", "P", "M", "G", "GG", "XG", "XGG", "EG", "EGG", "EXG"];
const ONE_SIZE_ALIASES = new Set(["U", "UN", "UNICO", "TU", "TAM UNICO", "TAMANHO UNICO"]);

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

/** Padroniza um tamanho digitado. Retorna "" se não sobrar nada. */
export function normalizeSize(raw: string): string {
  const full = raw.replace(/\s+/g, " ").trim();
  if (!full) return "";
  // reconhece "tamanho único" antes de cortar no limite de caracteres
  if (ONE_SIZE_ALIASES.has(fold(full).replace(/\./g, ""))) return ONE_SIZE;
  const value = full.slice(0, MAX_SIZE_LENGTH).trim();
  // tamanhos são sempre escritos em maiúsculas (p → P, xgg → XGG)
  return value.toUpperCase();
}

/** Chave usada para comparar se dois tamanhos são o mesmo. */
export function sizeKey(size: string): string {
  return fold(normalizeSize(size));
}

function rank(size: string): [number, number, string] {
  const s = fold(size);
  const letter = LETTER_ORDER.indexOf(s);
  if (letter >= 0) return [0, letter, s];
  const plus = /^G(\d+)$/.exec(s);
  if (plus) return [1, Number(plus[1]), s];
  const num = Number(s.replace(",", "."));
  if (s !== "" && Number.isFinite(num)) return [2, num, s];
  if (sizeKey(size) === fold(ONE_SIZE)) return [3, 0, s];
  return [4, 0, s];
}

/** Ordem: letras (PP→XGG), plus (G1→G4), numeração (crescente), Único, outros (A→Z). */
export function compareSizes(a: string, b: string): number {
  const [ga, na, sa] = rank(a);
  const [gb, nb, sb] = rank(b);
  return ga - gb || na - nb || sa.localeCompare(sb, "pt-BR");
}

export function sortSizes<T extends string>(sizes: readonly T[]): T[] {
  return [...sizes].sort(compareSizes);
}
