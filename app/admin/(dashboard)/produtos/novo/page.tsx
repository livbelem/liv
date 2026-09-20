import { ProductForm } from "@/components/admin/product-form";
import { getCategories } from "@/lib/data/products";

export default async function NewProductPage() {
  const categories = await getCategories();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl">Novo produto</h1>
        <p className="text-sm text-muted-foreground">
          Preencha os dados e monte a grade de tamanho e cor.
        </p>
      </div>
      <ProductForm categories={categories} />
    </div>
  );
}
