"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Search, ShoppingBag, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PaymentStatusBadge } from "@/components/admin/status-badge";
import { updateOrderStatus } from "@/app/admin/(dashboard)/pedidos/actions";
import { formatBRL, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  BOARD_COLUMNS,
  canMoveTo,
  columnFor,
  paymentMethodLabel,
  type BoardColumn,
  type BoardColumnId,
} from "@/lib/order-board";
import type { BoardOrder, PosProduct } from "@/lib/data/orders";
import { OrderDetailDialog } from "./order-detail-dialog";
import { ManualOrderDialog } from "./manual-order-dialog";

const COLUMN_ACCENT: Record<BoardColumnId, string> = {
  abandonado: "bg-amber-500",
  aguardando_pagamento: "bg-[color:var(--liv-tan)]",
  pago: "bg-emerald-600",
  em_preparacao: "bg-sky-600",
  enviado: "bg-indigo-600",
  entregue: "bg-[color:var(--liv-brown)]",
  cancelado: "bg-destructive",
};

export function OrdersBoard({
  orders,
  products,
  now,
}: {
  orders: BoardOrder[];
  products: PosProduct[];
  now: number;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<BoardColumnId | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        String(o.order_number).includes(q.replace("#", "")) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.email.toLowerCase().includes(q) ||
        (o.phone ?? "").includes(q)
    );
  }, [orders, query]);

  const byColumn = useMemo(() => {
    const map = new Map<BoardColumnId, BoardOrder[]>();
    for (const col of BOARD_COLUMNS) map.set(col.id, []);
    for (const o of filtered) map.get(columnFor(o, now))?.push(o);
    return map;
  }, [filtered, now]);

  const openOrder = orders.find((o) => o.id === openId) ?? null;

  async function moveTo(orderId: string, column: BoardColumn) {
    const order = orders.find((o) => o.id === orderId);
    if (!order || columnFor(order, now) === column.id) return;
    if (order.status === column.status) return;
    const check = canMoveTo(order, column);
    if (!check.ok) {
      toast.error(check.reason);
      return;
    }
    if (
      column.status === "cancelado" &&
      order.payment_status === "approved" &&
      !confirm(
        `O pedido #${order.order_number} já foi pago. Cancelar aqui não estorna o pagamento no Mercado Pago nem devolve o estoque automaticamente. Continuar?`
      )
    ) {
      return;
    }
    setMovingId(orderId);
    const result = await updateOrderStatus(orderId, column.status);
    setMovingId(null);
    if (!result.ok) {
      toast.error(result.error ?? "Não foi possível mover o pedido.");
      return;
    }
    toast.success(`Pedido #${order.order_number} movido para ${column.title}.`);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl">Pedidos</h1>
          <p className="text-sm text-muted-foreground">
            Arraste os cards entre as colunas para atualizar o status. Clique para ver os detalhes.
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="relative w-full sm:w-auto">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar nº, cliente, e-mail, telefone"
              className="h-9 w-full pl-8 sm:w-72"
            />
          </div>
          <Button onClick={() => setManualOpen(true)} className="h-9">
            <Plus className="size-4" /> Novo pedido manual
          </Button>
        </div>
      </div>

      <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
        <div className="flex min-w-max snap-x snap-mandatory gap-3 sm:gap-4 sm:snap-none">
          {BOARD_COLUMNS.map((col) => {
            const list = byColumn.get(col.id) ?? [];
            const sum = list.reduce((s, o) => s + Number(o.total), 0);
            const dragOrder = dragId ? orders.find((o) => o.id === dragId) : null;
            const allowed = dragOrder ? canMoveTo(dragOrder, col).ok : true;
            return (
              <section
                key={col.id}
                onDragOver={(e) => {
                  if (!dragId) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = allowed ? "move" : "none";
                  setOverColumn(col.id);
                }}
                onDragLeave={() => setOverColumn((c) => (c === col.id ? null : c))}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/plain") || dragId;
                  setOverColumn(null);
                  setDragId(null);
                  if (id) void moveTo(id, col);
                }}
                className={cn(
                  "flex w-[85vw] max-w-72 shrink-0 snap-start flex-col sm:w-72 rounded-xl border border-border bg-muted/40 transition-colors",
                  overColumn === col.id &&
                    (allowed
                      ? "border-[color:var(--liv-brown)] bg-[color:var(--liv-cream)]/60"
                      : "border-destructive/50 bg-destructive/5")
                )}
              >
                <header className="space-y-1 border-b border-border px-3 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-sm font-medium">
                      <span className={cn("size-2 rounded-full", COLUMN_ACCENT[col.id])} />
                      {col.title}
                    </h2>
                    <span className="rounded-full bg-background px-2 py-0.5 text-xs tabular-nums text-muted-foreground">
                      {list.length}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {col.hint}
                    {list.length > 0 && <> · {formatBRL(sum)}</>}
                  </p>
                </header>

                <div className="flex max-h-[calc(100vh-260px)] min-h-32 flex-col gap-2 overflow-y-auto p-2">
                  {list.map((o) => (
                    <OrderCard
                      key={o.id}
                      order={o}
                      moving={movingId === o.id}
                      dragging={dragId === o.id}
                      onOpen={() => setOpenId(o.id)}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", o.id);
                        e.dataTransfer.effectAllowed = "move";
                        setDragId(o.id);
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setOverColumn(null);
                      }}
                    />
                  ))}
                  {list.length === 0 && (
                    <p className="py-6 text-center text-xs text-muted-foreground">Nenhum pedido</p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      <OrderDetailDialog order={openOrder} onOpenChange={(open) => !open && setOpenId(null)} />
      <ManualOrderDialog
        open={manualOpen}
        onOpenChange={setManualOpen}
        products={products}
        onCreated={(id) => {
          router.refresh();
          setOpenId(id);
        }}
      />
    </div>
  );
}

function OrderCard({
  order,
  moving,
  dragging,
  onOpen,
  onDragStart,
  onDragEnd,
}: {
  order: BoardOrder;
  moving: boolean;
  dragging: boolean;
  onOpen: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
}) {
  const itemsCount = order.items.reduce((s, i) => s + i.quantity, 0);
  const isManual = order.payment_method?.startsWith("manual_") || order.mp_payment_id === "manual";
  const method = paymentMethodLabel(order.payment_method);
  return (
    <button
      type="button"
      draggable={!moving}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onOpen}
      className={cn(
        "w-full cursor-grab space-y-2 rounded-lg border border-border bg-background p-3 text-left shadow-xs transition hover:border-[color:var(--liv-brown)]/40 hover:shadow-sm active:cursor-grabbing",
        dragging && "opacity-40",
        moving && "animate-pulse"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium">#{order.order_number}</span>
        <span className="text-sm font-medium tabular-nums">{formatBRL(Number(order.total))}</span>
      </div>
      <div className="flex items-center gap-2">
        {order.items.some((i) => i.image) && (
          <div className="flex -space-x-2">
            {order.items
              .filter((i) => i.image)
              .slice(0, 3)
              .map((i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={i.id}
                  src={i.image!}
                  alt=""
                  loading="lazy"
                  className="size-8 rounded-md border-2 border-background object-cover"
                />
              ))}
          </div>
        )}
        <p className="min-w-0 truncate text-sm">{order.customer_name}</p>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <ShoppingBag className="size-3.5" />
        {itemsCount} {itemsCount === 1 ? "item" : "itens"}
        {order.items[0] && <span className="truncate">· {order.items[0].product_name}</span>}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <PaymentStatusBadge status={order.payment_status} />
        {isManual && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[color:var(--liv-cream)] px-2 py-0.5 text-[10px] text-[color:var(--liv-brown)]">
            <Store className="size-3" /> Manual
          </span>
        )}
        {method && !isManual && (
          <span className="text-[10px] text-muted-foreground">{method}</span>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground">{formatDateTime(order.created_at)}</p>
    </button>
  );
}
