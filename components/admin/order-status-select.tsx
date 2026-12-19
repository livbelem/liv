"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateOrderStatus } from "@/app/admin/(dashboard)/pedidos/actions";
import type { OrderStatus, PaymentStatus } from "@/lib/database.types";

const OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: "aguardando_pagamento", label: "Aguardando pagamento" },
  { value: "pago", label: "Pago" },
  { value: "em_preparacao", label: "Em preparação" },
  { value: "enviado", label: "Enviado" },
  { value: "entregue", label: "Entregue" },
  { value: "cancelado", label: "Cancelado" },
];

const PAID_STATUSES: OrderStatus[] = ["pago", "em_preparacao", "enviado", "entregue"];

export function OrderStatusSelect({
  orderId,
  status,
  paymentStatus,
}: {
  orderId: string;
  status: OrderStatus;
  /** com ele, desativa os status incoerentes com o pagamento */
  paymentStatus?: PaymentStatus;
}) {
  const isPaid = paymentStatus === "approved";
  function isDisabled(option: OrderStatus) {
    if (!paymentStatus || option === status) return false;
    if (PAID_STATUSES.includes(option)) return !isPaid;
    if (option === "aguardando_pagamento") return isPaid;
    return false;
  }
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [loading, setLoading] = useState(false);

  async function handleChange(newStatus: OrderStatus) {
    if (
      newStatus === "cancelado" &&
      isPaid &&
      !confirm(
        "Este pedido já foi pago. Cancelar aqui não estorna o pagamento no Mercado Pago nem devolve o estoque automaticamente. Continuar?"
      )
    ) {
      return;
    }
    setValue(newStatus);
    setLoading(true);
    const result = await updateOrderStatus(orderId, newStatus);
    if (!result.ok) {
      toast.error(result.error ?? "Não foi possível atualizar o status.");
      setValue(status);
    } else {
      toast.success("Status atualizado.");
      router.refresh();
    }
    setLoading(false);
  }

  return (
    <Select value={value} onValueChange={(v) => handleChange(v as OrderStatus)} disabled={loading}>
      <SelectTrigger className="w-56">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {OPTIONS.map((o) => (
          <SelectItem key={o.value} value={o.value} disabled={isDisabled(o.value)}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
