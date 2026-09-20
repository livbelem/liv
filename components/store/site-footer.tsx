import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border bg-[color:var(--liv-cream)]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
        <div className="space-y-3 md:col-span-2">
          <span className="font-heading text-2xl">LIV</span>
          <p className="max-w-xs text-sm text-muted-foreground">
            O básico que acompanha você. Peças essenciais, feitas para o dia a
            dia — do jeito LIV de vestir.
          </p>
        </div>

        <div className="space-y-3">
          <h4 className="text-sm font-medium">Ajuda</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              <Link href="/produtos" className="hover:text-foreground">
                Produtos
              </Link>
            </li>
            <li>
              <a href="#" className="hover:text-foreground">
                Trocas e devoluções
              </a>
            </li>
            <li>
              <a href="#" className="hover:text-foreground">
                Prazo de entrega
              </a>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <h4 className="text-sm font-medium">Pagamento</h4>
          <p className="text-sm text-muted-foreground">
            Pix, cartão e boleto via Mercado Pago.
          </p>
        </div>
      </div>
      <div className="border-t border-border px-4 py-4 text-center text-xs text-muted-foreground sm:px-6">
        © {new Date().getFullYear()} LIV Moda Casual. Todos os direitos
        reservados.
      </div>
    </footer>
  );
}
