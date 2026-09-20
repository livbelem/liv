import { cn } from "@/lib/utils";

const GRADIENTS = [
  "from-[#482e22] to-[#4d1e1e]",
  "from-[#d7c1ad] to-[#a67b5b]",
  "from-[#4d1e1e] to-[#2c1c15]",
  "from-[#8c6e4f] to-[#482e22]",
];

function hashToIndex(seed: string, mod: number) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 1000000;
  }
  return hash % mod;
}

export function ImagePlaceholder({
  seed = "liv",
  className,
}: {
  seed?: string;
  className?: string;
}) {
  const gradient = GRADIENTS[hashToIndex(seed, GRADIENTS.length)];

  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden bg-gradient-to-br",
        gradient,
        className
      )}
      aria-hidden="true"
    >
      <span className="font-heading text-3xl tracking-[0.3em] text-white/25 select-none">
        LIV
      </span>
    </div>
  );
}
