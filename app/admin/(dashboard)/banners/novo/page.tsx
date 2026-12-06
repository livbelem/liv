import { BannerForm } from "@/components/admin/banner-form";
import { getCategories } from "@/lib/data/products";
import { isBannerPlacement } from "@/lib/banner-placements";

export default async function NewBannerPage({
  searchParams,
}: {
  searchParams: Promise<{ local?: string }>;
}) {
  const [{ local }, categories] = await Promise.all([searchParams, getCategories()]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl">Novo banner</h1>
        <p className="text-sm text-muted-foreground">
          Escolha onde ele aparece no site e envie a imagem no tamanho recomendado.
        </p>
      </div>
      <BannerForm
        categories={categories}
        initialPlacement={isBannerPlacement(local) ? local : "hero"}
      />
    </div>
  );
}
