import { getImageProps } from "next/image";
import { cn } from "@/lib/utils";

/**
 * Imagem de banner com arte separada para celular (art direction): telas a
 * partir de 640px recebem a arte de computador; abaixo disso, a de celular
 * (ou a de computador, se não houver). Só a imagem certa é baixada.
 * O tamanho vem do contêiner (aspect-* no className); a imagem cobre a área.
 */
export function ResponsiveBanner({
  src,
  mobileSrc,
  alt,
  priority = false,
  sizes = "100vw",
  className,
}: {
  src: string;
  mobileSrc?: string | null;
  alt: string;
  priority?: boolean;
  sizes?: string;
  className?: string;
}) {
  const common = { alt, sizes, quality: 80, priority };
  const {
    props: { srcSet: desktopSrcSet },
  } = getImageProps({ ...common, src, width: 1920, height: 720 });
  const {
    props: { srcSet: mobileSrcSet, ...rest },
  } = getImageProps({ ...common, src: mobileSrc || src, width: 800, height: 1000 });

  return (
    <div className={cn("relative w-full overflow-hidden bg-muted", className)}>
      <picture>
        <source media="(min-width: 640px)" srcSet={desktopSrcSet} />
        {/* eslint-disable-next-line jsx-a11y/alt-text -- alt vem em rest */}
        <img
          {...rest}
          srcSet={mobileSrcSet}
          className="absolute inset-0 h-full w-full object-cover"
        />
      </picture>
    </div>
  );
}
