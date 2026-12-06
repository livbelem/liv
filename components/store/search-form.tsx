import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

/** Busca de produtos: formulário GET comum, funciona sem JavaScript. */
export function SearchForm({ className }: { className?: string }) {
  return (
    <form action="/produtos" method="get" role="search" className={cn("relative", className)}>
      <label htmlFor="busca-produtos" className="sr-only">
        Buscar produtos
      </label>
      <input
        id="busca-produtos"
        name="busca"
        type="search"
        placeholder="O que você procura?"
        maxLength={80}
        autoComplete="off"
        className="h-10 w-full rounded-full border border-border bg-muted/50 pl-4 pr-11 text-sm outline-none transition focus:border-[color:var(--liv-brown)] focus:bg-background"
      />
      <button
        type="submit"
        aria-label="Buscar"
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
      >
        <Search className="size-4" />
      </button>
    </form>
  );
}
