import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getAllBanners } from "@/lib/data/banners";
import { getCategories } from "@/lib/data/products";
import { BannerRowActions } from "@/components/admin/banner-row-actions";

export default async function AdminBannersPage() {
  const [banners, categories] = await Promise.all([getAllBanners(), getCategories()]);
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl">Banners</h1>
          <p className="text-sm text-muted-foreground">
            Carrossel da home e banners de topo por categoria.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/banners/novo">
            <Plus className="size-4" /> Novo banner
          </Link>
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-background">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="p-4">Banner</th>
              <th className="p-4">Onde aparece</th>
              <th className="p-4">Status</th>
              <th className="p-4"></th>
            </tr>
          </thead>
          <tbody>
            {banners.map((b) => (
              <tr key={b.id} className="border-b border-border/60 last:border-0">
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={b.image_url}
                      alt=""
                      className="h-10 w-20 rounded object-cover"
                    />
                    <Link
                      href={`/admin/banners/${b.id}/editar`}
                      className="font-medium hover:underline"
                    >
                      {b.title}
                    </Link>
                  </div>
                </td>
                <td className="p-4 text-muted-foreground">
                  {b.category_id ? categoryName.get(b.category_id) ?? "Categoria" : "Home"}
                </td>
                <td className="p-4">
                  <Badge variant={b.active ? "default" : "secondary"}>
                    {b.active ? "Ativo" : "Inativo"}
                  </Badge>
                </td>
                <td className="p-4">
                  <BannerRowActions bannerId={b.id} />
                </td>
              </tr>
            ))}
            {banners.length === 0 && (
              <tr>
                <td colSpan={4} className="p-8 text-center text-sm text-muted-foreground">
                  Nenhum banner cadastrado ainda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
