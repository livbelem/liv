import Image from "next/image";
import type { Banner } from "@/lib/database.types";

export function CategoryBanner({ banner }: { banner: Banner }) {
  return (
    <div className="relative mb-8 aspect-[21/6] w-full overflow-hidden rounded-lg">
      <Image
        src={banner.image_url}
        alt={banner.title}
        fill
        sizes="100vw"
        className="object-cover"
      />
    </div>
  );
}
