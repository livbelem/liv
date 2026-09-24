import Image from "next/image";
import { ImagePlaceholder } from "./image-placeholder";
import { cn } from "@/lib/utils";

export function CartItemImage({
  image,
  seed,
  alt,
  className,
}: {
  image: string | null;
  seed: string;
  alt: string;
  className?: string;
}) {
  return (
    <div className={cn("relative shrink-0 overflow-hidden rounded-md bg-muted", className)}>
      {image ? (
        <Image src={image} alt={alt} fill sizes="120px" className="object-cover" />
      ) : (
        <ImagePlaceholder seed={seed} className="h-full w-full" />
      )}
    </div>
  );
}

export function CartItemVariant({
  size,
  colorName,
  colorHex,
}: {
  size: string;
  colorName: string;
  colorHex: string | null;
}) {
  return (
    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <span
          className="size-3 rounded-full border border-border"
          style={{ backgroundColor: colorHex ?? "#ccc" }}
        />
        {colorName}
      </span>
      <span aria-hidden>·</span>
      <span>Tam. {size}</span>
    </p>
  );
}
