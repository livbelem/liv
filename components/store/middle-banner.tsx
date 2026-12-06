import Link from "next/link";
import type { Banner } from "@/lib/database.types";
import { ResponsiveBanner } from "./responsive-banner";

/** Banner largo no meio da home (primeiro ativo da fila). */
export function MiddleBanner({ banner }: { banner: Banner | undefined }) {
  if (!banner) return null;
  const image = (
    <ResponsiveBanner
      src={banner.image_url}
      mobileSrc={banner.mobile_image_url}
      alt={banner.title}
      className="aspect-square rounded-lg sm:aspect-[96/25]"
    />
  );
  return (
    <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-14">
      {banner.link_url ? (
        <Link href={banner.link_url} aria-label={banner.title} className="block">
          {image}
        </Link>
      ) : (
        image
      )}
    </section>
  );
}
