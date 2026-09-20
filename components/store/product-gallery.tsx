"use client";

import Image from "next/image";
import { ImagePlaceholder } from "./image-placeholder";
import type { ProductImage } from "@/lib/database.types";

export function ProductGallery({
  productSlug,
  productName,
  images,
  selectedColor,
}: {
  productSlug: string;
  productName: string;
  images: ProductImage[];
  selectedColor: string | undefined;
}) {
  const colorPhotos = selectedColor
    ? images.filter((img) => img.color_name === selectedColor)
    : [];
  const generalPhotos = images.filter((img) => !img.color_name);
  const shown = colorPhotos.length > 0 ? colorPhotos : generalPhotos;

  if (shown.length === 0) {
    return (
      <ImagePlaceholder
        seed={selectedColor ? `${productSlug}-${selectedColor}` : productSlug}
        className="aspect-[3/4] rounded-lg sm:col-span-2"
      />
    );
  }

  return (
    <>
      {shown.map((img, i) => (
        <div
          key={img.id}
          className="relative aspect-[3/4] overflow-hidden rounded-lg bg-muted first:sm:col-span-2"
        >
          <Image
            src={img.url}
            alt={productName}
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
            priority={i === 0}
          />
        </div>
      ))}
    </>
  );
}
