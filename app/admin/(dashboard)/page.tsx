import Link from "next/link";
import { DollarSign, ShoppingBag, Receipt, AlertTriangle } from "lucide-react";
import {
  getDashboardStats,
  getSalesLast14Days,
  getTopSellingProducts,
} from "@/lib/data/dashboard";
import { KpiCard } from "@/components/admin/kpi-card";
import { SalesChart } from "@/components/admin/sales-chart";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/admin/status-badge";
import { formatBRL, formatDateTime } from "@/lib/format";

export default async function AdminDashboardPage() {
  const [stats, salesSeries, topProducts] = await Promise.all([
    getDashboardStats(),
    getSalesLast14Days(),
    getTopSellingProducts(),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-2xl">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Visão geral da loja LIV Moda Casual.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Vendas hoje"
          value={formatBRL(stats.salesToday)}
          hint={`${stats.ordersToday} pedido(s)`}
          icon={DollarSign}
        />
        <KpiCard
          label="Vendas no mês"
          value={formatBRL(stats.salesMonth)}
          hint={`${stats.ordersMonth} pedido(s)`}
          icon={ShoppingBag}
        />
        <KpiCard
          label="Ticket médio (mês)"
          value={formatBRL(stats.avgTicketMonth)}
          icon={Receipt}
        />
        <KpiCard
          label="Pedidos pendentes"
          value={String(stats.pendingOrders)}
          icon={AlertTriangle}
          accent={stats.pendingOrders > 0}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="rounded-lg border border-border bg-background p-5">
          <h2 className="font-heading text-lg">Vendas — últimos 14 dias</h2>
          <div className="mt-4">
            <SalesChart data={salesSeries} />
          </div>
        </div>

        <div className="rounded-lg border border-border bg-background p-5">
          <h2 className="font-heading text-lg">Mais vendidos</h2>
          {topProducts.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Sem vendas registradas ainda.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {topProducts.map((p, i) => (
                <li key={p.name} className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2">
                    <span className="flex size-5 items-center justify-center rounded-full bg-muted text-[11px] font-medium">
                      {i + 1}
                    </span>
                    <span className="line-clamp-1">{p.name}</span>
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {p.quantity} un.
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="rounded-lg border border-border bg-background">
          <div className="flex items-center justify-between border-b border-border p-5">
            <h2 className="font-heading text-lg">Pedidos recentes</h2>
            <Link href="/admin/pedidos" className="text-xs text-muted-foreground hover:text-foreground">
              Ver todos
            </Link>
          </div>
          <div className="divide-y divide-border">
            {stats.recentOrders.length === 0 && (
              <p className="p-5 text-sm text-muted-foreground">Nenhum pedido ainda.</p>
            )}
            {stats.recentOrders.map((order) => (
              <Link
                key={order.id}
                href={`/admin/pedidos/${order.id}`}
                className="flex items-center justify-between gap-3 p-4 text-sm hover:bg-muted/50"
              >
                <div>
                  <p className="font-medium">
                    #{order.order_number} · {order.customer_name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(order.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{formatBRL(order.total)}</span>
                  <OrderStatusBadge status={order.status} />
                  <PaymentStatusBadge status={order.payment_status} />
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-background">
          <div className="flex items-center justify-between border-b border-border p-5">
            <h2 className="font-heading text-lg">Estoque baixo</h2>
            <Link href="/admin/estoque" className="text-xs text-muted-foreground hover:text-foreground">
              Ver estoque
            </Link>
          </div>
          <div className="divide-y divide-border">
            {stats.lowStock.length === 0 && (
              <p className="p-5 text-sm text-muted-foreground">
                Nenhuma variação com estoque baixo.
              </p>
            )}
            {stats.lowStock.slice(0, 8).map((v) => (
              <div key={v.id} className="flex items-center justify-between gap-3 p-4 text-sm">
                <div>
                  <p className="font-medium">{v.product?.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {v.size} · {v.color_name}
                  </p>
                </div>
                <span className="font-medium text-accent">
                  {v.stock_quantity} un.
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
