"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { receivePurchase } from "@/app/admin/(dashboard)/compras/actions";

export function ReceivePurchaseButton({ purchaseId }: { purchaseId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);
    const result = await receivePurchase(purchaseId);
    if (!result.ok) {
      toast.error(result.error ?? "Não foi possível confirmar o recebimento.");
      setLoading(false);
      return;
    }
    toast.success("Compra recebida — estoque atualizado.");
    router.refresh();
  }

  return (
    <Button size="sm" variant="secondary" onClick={handleClick} disabled={loading}>
      {loading ? "Confirmando..." : "Marcar como recebida"}
    </Button>
  );
}
