import { redirect } from "next/navigation";
import { requireActiveAdmin } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";
import { getStoreSettings } from "@/lib/data/store-settings";
import { PaymentSettingsForm } from "@/components/admin/payment-settings-form";

export default async function AdminPaymentsPage() {
  if (!(await requireActiveAdmin())) redirect("/admin/login");

  const { settings, ready } = await getStoreSettings(await createClient());

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl">Pagamentos e frete</h1>
        <p className="text-sm text-muted-foreground">
          Condições aplicadas na loja e no Mercado Pago: desconto no Pix, parcelas por valor da
          compra e frete grátis.
        </p>
      </div>

      {!ready && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Falta preparar o banco de dados: rode o arquivo
          supabase/migrations/0009_payment_settings.sql no SQL Editor do Supabase e recarregue
          esta página. Até lá a loja mostra os valores abaixo, mas o checkout fica pausado.
        </div>
      )}

      <PaymentSettingsForm initial={settings} disabled={!ready} />
    </div>
  );
}
