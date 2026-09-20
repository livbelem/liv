"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowUp, ArrowDown, Trash2 } from "lucide-react";
import { moveBanner, deleteBanner } from "@/app/admin/(dashboard)/banners/actions";

export function BannerRowActions({ bannerId }: { bannerId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleMove(direction: "up" | "down") {
    setLoading(true);
    const result = await moveBanner(bannerId, direction);
    if (!result.ok) toast.error(result.error ?? "Não foi possível mover o banner.");
    router.refresh();
    setLoading(false);
  }

  async function handleDelete() {
    if (!confirm("Remover este banner?")) return;
    setLoading(true);
    const result = await deleteBanner(bannerId);
    if (!result.ok) {
      toast.error(result.error ?? "Não foi possível remover o banner.");
      setLoading(false);
      return;
    }
    toast.success("Banner removido.");
    router.refresh();
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <button
        onClick={() => handleMove("up")}
        disabled={loading}
        className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        aria-label="Mover para cima"
      >
        <ArrowUp className="size-4" />
      </button>
      <button
        onClick={() => handleMove("down")}
        disabled={loading}
        className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        aria-label="Mover para baixo"
      >
        <ArrowDown className="size-4" />
      </button>
      <button
        onClick={handleDelete}
        disabled={loading}
        className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive"
        aria-label="Remover banner"
      >
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}
