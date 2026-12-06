/**
 * Locais de banner da vitrine: fonte única para o painel (formulário/lista) e
 * para a loja. Precisa bater com o check de banners.placement (migration 0008).
 */

export const BANNER_PLACEMENTS = [
  "announcement",
  "hero",
  "home_grid",
  "home_middle",
  "category_tile",
  "category_top",
] as const;

export type BannerPlacement = (typeof BANNER_PLACEMENTS)[number];

export interface PlacementInfo {
  label: string;
  description: string;
  /** precisa de imagem (a faixa de avisos é só texto) */
  needsImage: boolean;
  /** precisa escolher uma categoria */
  needsCategory: boolean;
  /** tamanho recomendado da imagem para computador / celular */
  desktopSize?: string;
  mobileSize?: string;
  /** proporção do preview no painel */
  desktopAspect: string;
  mobileAspect: string;
}

export const PLACEMENT_INFO: Record<BannerPlacement, PlacementInfo> = {
  announcement: {
    label: "Faixa de avisos (topo)",
    description:
      "Frase curta na faixa do topo de todas as páginas. Com mais de uma, elas se alternam.",
    needsImage: false,
    needsCategory: false,
    desktopAspect: "",
    mobileAspect: "",
  },
  hero: {
    label: "Carrossel principal (home)",
    description: "Banner grande logo abaixo do menu. Com mais de um, vira carrossel.",
    needsImage: true,
    needsCategory: false,
    desktopSize: "1920 × 720 px",
    mobileSize: "800 × 1000 px",
    desktopAspect: "aspect-[8/3]",
    mobileAspect: "aspect-[4/5]",
  },
  home_grid: {
    label: "Banners secundários (home)",
    description:
      "Banners lado a lado abaixo das categorias (2 ou 3 por linha). Bons para coleções e promoções.",
    needsImage: true,
    needsCategory: false,
    desktopSize: "900 × 1100 px",
    desktopAspect: "aspect-[9/11]",
    mobileAspect: "aspect-[9/11]",
  },
  home_middle: {
    label: "Banner do meio (home)",
    description: "Banner largo entre as vitrines de produtos, no meio da página inicial.",
    needsImage: true,
    needsCategory: false,
    desktopSize: "1920 × 500 px",
    mobileSize: "800 × 800 px",
    desktopAspect: "aspect-[96/25]",
    mobileAspect: "aspect-square",
  },
  category_tile: {
    label: "Foto do círculo da categoria (home)",
    description:
      "Foto que aparece no círculo da categoria na página inicial. Sem foto, o círculo usa a cor da marca.",
    needsImage: true,
    needsCategory: true,
    desktopSize: "400 × 400 px",
    desktopAspect: "aspect-square",
    mobileAspect: "aspect-square",
  },
  category_top: {
    label: "Topo da página da categoria",
    description: "Banner no topo da lista de produtos de uma categoria.",
    needsImage: true,
    needsCategory: true,
    desktopSize: "1920 × 480 px",
    mobileSize: "800 × 600 px",
    desktopAspect: "aspect-[4/1]",
    mobileAspect: "aspect-[4/3]",
  },
};

export function isBannerPlacement(value: unknown): value is BannerPlacement {
  return typeof value === "string" && (BANNER_PLACEMENTS as readonly string[]).includes(value);
}

/** Local do banner; banners anteriores à migration 0008 não têm a coluna. */
export function placementOf(banner: { placement?: string | null; category_id: string | null }): BannerPlacement {
  if (isBannerPlacement(banner.placement)) return banner.placement;
  return banner.category_id ? "category_top" : "hero";
}
