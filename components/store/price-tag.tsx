import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";

export function PriceTag({
  price,
  compareAtPrice,
  size = "md",
  className,
}: {
  price: number;
  compareAtPrice?: number | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const hasDiscount = !!compareAtPrice && compareAtPrice > price;
  const sizes = {
    sm: "text-sm",
    md: "text-base",
    lg: "text-2xl",
  };

  return (
    <div className={cn("flex items-baseline gap-2", className)}>
      <span className={cn("font-medium text-foreground", sizes[size])}>
        {formatBRL(price)}
      </span>
      {hasDiscount && (
        <span className="text-muted-foreground text-sm line-through">
          {formatBRL(compareAtPrice!)}
        </span>
      )}
    </div>
  );
}
