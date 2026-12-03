import { revalidatePath, revalidateTag } from "next/cache";

/** Tag dos dados da vitrine guardados com unstable_cache (lib/data/catalog-cache.ts). */
export const CATALOG_TAG = "catalog";

/**
 * Renova a loja inteira depois de uma mudança no catálogo, estoque ou banners:
 * as páginas em cache (ISR) e os dados em cache da listagem de produtos.
 * Mudanças no painel são raras, então renovar tudo é simples e seguro.
 */
export function revalidateStore() {
  revalidatePath("/", "layout");
  // expire 0: a próxima visita já busca os dados novos (sem servir o antigo)
  revalidateTag(CATALOG_TAG, { expire: 0 });
}
