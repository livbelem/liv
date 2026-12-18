import Link from "next/link";
import { Lock } from "lucide-react";
import { getCachedCategoriesInStock, getCachedStoreSettings } from "@/lib/data/catalog-cache";
import { formatBRLShort } from "@/lib/format";

const PAYMENT_METHODS = ["Pix", "Cartão de crédito", "Boleto"];

export async function SiteFooter() {
  const [categories, settings] = await Promise.all([
    getCachedCategoriesInStock(),
    getCachedStoreSettings(),
  ]);
  const maxInstallments = Math.max(1, ...settings.installmentRules.map((r) => r.installments));

  return (
    <footer className="mt-20 border-t border-border bg-[color:var(--liv-cream)] sm:mt-24">
      {/* celular: 1 coluna · tablet: 2 · computador: 4 */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 sm:py-14 lg:grid-cols-4">
        <div className="space-y-3">
          <span className="font-heading text-3xl">LIV</span>
          <p className="max-w-xs text-sm text-muted-foreground">
            O básico que acompanha você. Peças essenciais, feitas para o dia a dia — do jeito
            LIV de vestir.
          </p>
        </div>

        <div className="space-y-3">
          <h4 className="text-sm font-medium">Comprar</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              <Link href="/produtos" className="hover:text-foreground">
                Novidades
              </Link>
            </li>
            <li>
              <Link href="/produtos?ofertas=1" className="hover:text-foreground">
                Ofertas
              </Link>
            </li>
            {categories.slice(0, 8).map((c) => (
              <li key={c.id}>
                <Link href={`/produtos?categoria=${c.slug}`} className="hover:text-foreground">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          <h4 className="text-sm font-medium">Ajuda</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              <Link href="/carrinho" className="hover:text-foreground">
                Minha sacola
              </Link>
            </li>
            <li>Frete grátis a partir de {formatBRLShort(settings.freeShippingMin)}</li>
            {settings.pixDiscountPercent > 0 && (
              <li>{settings.pixDiscountPercent.toLocaleString("pt-BR")}% de desconto no Pix</li>
            )}
            {maxInstallments > 1 && (
              <li>
                Até {maxInstallments}x{settings.installmentsInterestFree ? " sem juros" : ""} no cartão
              </li>
            )}
            {settings.maxInstallments > maxInstallments && (
              <li>Ou em até {settings.maxInstallments}x com juros do cartão</li>
            )}
            <li>Troca fácil em até 7 dias</li>
          </ul>
        </div>

        <div className="space-y-4">
          <div className="space-y-3">
            <h4 className="text-sm font-medium">Formas de pagamento</h4>
            <div className="flex flex-wrap gap-2">
              {PAYMENT_METHODS.map((m) => (
                <span
                  key={m}
                  className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium"
                >
                  {m}
                </span>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Processado pelo Mercado Pago.</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Lock className="size-3.5" /> Compra segura · conexão protegida (HTTPS)
          </div>
        </div>
      </div>

      <div className="border-t border-border px-4 py-4 text-center text-xs text-muted-foreground sm:px-6">
        © {new Date().getFullYear()} LIV Moda Casual. Todos os direitos reservados.
      </div>
    </footer>
  );
}
