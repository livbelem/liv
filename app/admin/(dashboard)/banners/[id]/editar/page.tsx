import { notFound } from "next/navigation";
import { BannerForm } from "@/components/admin/banner-form";
import { getCategories } from "@/lib/data/products";
import { getBannerById } from "@/lib/data/banners";
import { placementOf } from "@/lib/banner-placements";
import type { BannerInput } from "@/lib/validations/banner";

export default async function EditBannerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [banner, categories] = await Promise.all([getBannerById(id), getCategories()]);

  if (!banner) notFound();

  const defaultValues: BannerInput = {
    placement: placementOf(banner),
    title: banner.title,
    imageUrl: banner.image_url || undefined,
    mobileImageUrl: banner.mobile_image_url ?? null,
    linkUrl: banner.link_url ?? undefined,
    categoryId: banner.category_id,
    active: banner.active,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl">Editar banner</h1>
        <p className="text-sm text-muted-foreground">{banner.title}</p>
      </div>
      <BannerForm categories={categories} bannerId={banner.id} defaultValues={defaultValues} />
    </div>
  );
}
