import { BannerForm } from "@/components/admin/banner-form";
import { getCategories } from "@/lib/data/products";

export default async function NewBannerPage() {
  const categories = await getCategories();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl">Novo banner</h1>
        <p className="text-sm text-muted-foreground">
          Cadastre um banner para o carrossel da home ou para o topo de uma categoria.
        </p>
      </div>
      <BannerForm categories={categories} />
    </div>
  );
}
