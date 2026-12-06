import Link from "next/link";
import type { Banner } from "@/lib/database.types";
import { ResponsiveBanner } from "./responsive-banner";

/** Banner do topo da categoria: arte de celular (4:3) e de computador (4:1). */
export function CategoryBanner({ banner }: { banner: Banner }) {
  const image = (
    <ResponsiveBanner
      src={banner.image_url}
      mobileSrc={banner.mobile_image_url}
      alt={banner.title}
      priority
      className="aspect-[4/3] rounded-lg sm:aspect-[4/1]"
    />
  );
  return (
    <div className="mb-6 sm:mb-8">
      {banner.link_url ? (
        <Link href={banner.link_url} aria-label={banner.title} className="block">
          {image}
        </Link>
      ) : (
        image
      )}
    </div>
  );
}
