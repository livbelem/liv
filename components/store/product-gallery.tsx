"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";
import { cn } from "@/lib/utils";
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
  const sorted = [...images].sort((a, b) => a.position - b.position);
  const colorPhotos = selectedColor ? sorted.filter((img) => img.color_name === selectedColor) : [];
  const generalPhotos = sorted.filter((img) => !img.color_name);
  const shown = colorPhotos.length > 0 ? colorPhotos : generalPhotos.length > 0 ? generalPhotos : sorted;

  if (shown.length === 0) {
    return (
      <ImagePlaceholder
        seed={selectedColor ? `${productSlug}-${selectedColor}` : productSlug}
        className="aspect-[3/4] rounded-lg"
      />
    );
  }

  // trocar de cor recomeça a galeria na primeira foto daquela cor
  return <Gallery key={shown.map((i) => i.id).join()} images={shown} productName={productName} />;
}

function Gallery({ images, productName }: { images: ProductImage[]; productName: string }) {
  const [index, setIndex] = useState(0);
  const carouselRef = useRef<HTMLDivElement>(null);
  const current = images[index] ?? images[0];
  const many = images.length > 1;

  function select(i: number) {
    const next = (i + images.length) % images.length;
    setIndex(next);
    // celular/tablet: leva o carrossel até a foto escolhida
    const el = carouselRef.current;
    if (el && el.offsetParent !== null) {
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    }
  }

  return (
    <div className="flex flex-col gap-3 lg:flex-row-reverse lg:items-start">
      <div className="relative min-w-0 flex-1">
        {/* computador: foto em destaque com zoom ao passar o mouse */}
        <ZoomImage key={current.id} src={current.url} alt={productName} />

        {/* celular e tablet: deslizar com o dedo */}
        <div
          ref={carouselRef}
          className="flex snap-x snap-mandatory overflow-x-auto rounded-lg [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden"
          onScroll={(e) => {
            const el = e.currentTarget;
            const i = Math.round(el.scrollLeft / el.clientWidth);
            if (i !== index) setIndex(i);
          }}
        >
          {images.map((img, i) => (
            <div key={img.id} className="relative aspect-[3/4] w-full shrink-0 snap-center bg-muted">
              <Image
                src={img.url}
                alt={`${productName} — foto ${i + 1}`}
                fill
                sizes="(min-width: 640px) 60vw, 100vw"
                className="object-cover"
                priority={i === 0}
              />
            </div>
          ))}
        </div>

        {many && (
          <>
            <button
              type="button"
              onClick={() => select(index - 1)}
              aria-label="Foto anterior"
              className="absolute top-1/2 left-3 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-background/85 shadow-sm backdrop-blur transition hover:bg-background lg:flex"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => select(index + 1)}
              aria-label="Próxima foto"
              className="absolute top-1/2 right-3 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-background/85 shadow-sm backdrop-blur transition hover:bg-background lg:flex"
            >
              <ChevronRight className="size-5" />
            </button>
            <span className="pointer-events-none absolute top-3 right-3 rounded-full bg-black/45 px-2 py-0.5 text-xs text-white tabular-nums lg:hidden">
              {index + 1}/{images.length}
            </span>
          </>
        )}
      </div>

      {many && (
        <div
          className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin] lg:max-h-[calc(100vh-8rem)] lg:w-20 lg:shrink-0 lg:flex-col lg:overflow-x-visible lg:overflow-y-auto lg:pb-0"
          role="tablist"
          aria-label="Fotos do produto"
        >
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Ver foto ${i + 1}`}
              onClick={() => select(i)}
              onMouseEnter={() => window.matchMedia("(hover: hover)").matches && setIndex(i)}
              className={cn(
                "relative aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-md border-2 bg-muted transition lg:w-full",
                i === index
                  ? "border-[color:var(--liv-brown)]"
                  : "border-transparent opacity-70 hover:opacity-100"
              )}
            >
              <Image src={img.url} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Foto principal no computador: passar o mouse amplia a parte apontada. */
function ZoomImage({ src, alt }: { src: string; alt: string }) {
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");

  return (
    <div
      className="group relative hidden aspect-[3/4] cursor-zoom-in overflow-hidden rounded-lg bg-muted lg:block"
      onMouseEnter={() => setZoom(true)}
      onMouseLeave={() => setZoom(false)}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        setOrigin(`${x}% ${y}%`);
      }}
    >
      <Image
        src={src}
        alt={alt}
        fill
        priority
        quality={90}
        sizes="(min-width: 1024px) 70vw, 100vw"
        className={cn(
          "object-cover transition-transform duration-200 ease-out",
          zoom ? "scale-[2.2]" : "scale-100"
        )}
        style={{ transformOrigin: origin }}
      />
      <span className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-background/85 px-2.5 py-1 text-[11px] text-muted-foreground opacity-100 shadow-sm transition-opacity group-hover:opacity-0">
        <ZoomIn className="size-3.5" /> Passe o mouse para ampliar
      </span>
    </div>
  );
}
