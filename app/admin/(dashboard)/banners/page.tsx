import Link from "next/link";
import { Plus, Type } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getAllBanners } from "@/lib/data/banners";
import { getCategories } from "@/lib/data/products";
import { BannerRowActions } from "@/components/admin/banner-row-actions";
import { BANNER_PLACEMENTS, PLACEMENT_INFO, placementOf } from "@/lib/banner-placements";

export default async function AdminBannersPage() {
  const [banners, categories] = await Promise.all([getAllBanners(), getCategories()]);
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl">Banners</h1>
          <p className="text-sm text-muted-foreground">
            Imagens e avisos da vitrine, organizados por onde aparecem no site.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/banners/novo">
            <Plus className="size-4" /> Novo banner
          </Link>
        </Button>
      </div>

      {BANNER_PLACEMENTS.map((placement) => {
        const info = PLACEMENT_INFO[placement];
        const items = banners.filter((b) => placementOf(b) === placement);
        return (
          <section key={placement} className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="font-heading text-lg">{info.label}</h2>
                <p className="text-xs text-muted-foreground">
                  {info.description}
                  {info.desktopSize && ` Imagem: ${info.desktopSize}.`}
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href={`/admin/banners/novo?local=${placement}`}>
                  <Plus className="size-4" /> Adicionar
                </Link>
              </Button>
            </div>

            <div className="overflow-x-auto rounded-lg border border-border bg-background">
              <table className="w-full text-sm">
                <tbody>
                  {items.map((b) => (
                    <tr key={b.id} className="border-b border-border/60 last:border-0">
                      <td className="p-3 sm:p-4">
                        <div className="flex items-center gap-3">
                          {b.image_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={b.image_url} alt="" className="h-10 w-20 shrink-0 rounded object-cover" />
                          ) : (
                            <span className="flex h-10 w-20 shrink-0 items-center justify-center rounded bg-[color:var(--liv-brown)] text-[color:var(--liv-cream)]">
                              <Type className="size-4" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <Link href={`/admin/banners/${b.id}/editar`} className="line-clamp-1 font-medium hover:underline">
                              {b.title}
                            </Link>
                            <p className="text-xs text-muted-foreground">
                              {b.category_id ? categoryName.get(b.category_id) ?? "Categoria" : ""}
                              {b.mobile_image_url ? (b.category_id ? " · " : "") + "com arte para celular" : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="w-24 p-3 sm:p-4">
                        <Badge variant={b.active ? "default" : "secondary"}>
                          {b.active ? "Ativo" : "Inativo"}
                        </Badge>
                      </td>
                      <td className="w-32 p-3 sm:p-4">
                        <BannerRowActions bannerId={b.id} />
                      </td>
                    </tr>
                  ))}
                  {items.length === 0 && (
                    <tr>
                      <td className="p-5 text-center text-sm text-muted-foreground">
                        Nenhum banner aqui ainda.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}
