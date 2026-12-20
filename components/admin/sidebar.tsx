"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Boxes,
  Truck,
  ShoppingCart,
  Users,
  Image as ImageIcon,
  Wallet,
  CreditCard,
  UserCog,
  LogOut,
  Menu,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { signOutAction } from "@/app/admin/logout-action";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/produtos", label: "Produtos", icon: Package },
  { href: "/admin/banners", label: "Banners", icon: ImageIcon },
  { href: "/admin/estoque", label: "Estoque", icon: Boxes },
  { href: "/admin/compras", label: "Compras", icon: Truck },
  { href: "/admin/pedidos", label: "Pedidos", icon: ShoppingCart },
  { href: "/admin/financeiro", label: "Financeiro", icon: Wallet },
  { href: "/admin/pagamentos", label: "Pagamentos", icon: CreditCard },
  { href: "/admin/usuarios", label: "Usuários", icon: UserCog },
];

export function AdminSidebar({ email }: { email?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* computador: menu fixo na lateral */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex">
        <SidebarContent email={email} />
      </aside>

      {/* celular e tablet: barra no topo com o menu numa gaveta */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-sidebar-border bg-sidebar px-4 text-sidebar-foreground lg:hidden">
        <div className="flex items-baseline gap-2">
          <span className="font-heading text-xl">LIV</span>
          <span className="text-[10px] tracking-[0.25em] text-muted-foreground">ADMIN</span>
        </div>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              aria-label="Abrir menu"
              className="flex size-10 items-center justify-center rounded-md hover:bg-sidebar-accent"
            >
              <Menu className="size-5" />
            </button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 gap-0 bg-sidebar p-0 text-sidebar-foreground">
            <SheetTitle className="sr-only">Menu do painel</SheetTitle>
            <SidebarContent email={email} onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </header>
    </>
  );
}

function SidebarContent({ email, onNavigate }: { email?: string; onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 py-6">
        <span className="font-heading text-2xl">LIV</span>
        <p className="text-[10px] tracking-[0.25em] text-muted-foreground">
          ADMIN
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {NAV_ITEMS.map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors lg:py-2",
                isActive
                  ? "bg-sidebar-primary text-sidebar-primary-foreground"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )}
            >
              <item.icon className="size-4" strokeWidth={1.75} />
              {item.label}
            </Link>
          );
        })}

        <div className="flex cursor-not-allowed items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/35">
          <Users className="size-4" strokeWidth={1.75} />
          CRM
          <span className="ml-auto rounded-full bg-sidebar-accent px-1.5 py-0.5 text-[9px] font-medium text-sidebar-accent-foreground">
            em breve
          </span>
        </div>
      </nav>

      <div className="border-t border-sidebar-border p-3">
        {email && (
          <p className="truncate px-3 pb-2 text-xs text-muted-foreground">
            {email}
          </p>
        )}
        <form action={signOutAction}>
          <button
            type="submit"
            className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <LogOut className="size-4" strokeWidth={1.75} />
            Sair
          </button>
        </form>
      </div>
    </div>
  );
}
