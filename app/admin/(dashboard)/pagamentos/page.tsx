import { redirect } from "next/navigation";
import { requireActiveAdmin } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";
import { getStoreSettings } from "@/lib/data/store-settings";
import { PaymentSettingsForm } from "@/components/admin/payment-settings-form";
import { isPixEnabled } from "@/lib/mercadopago";

export default async function AdminPaymentsPage() {
  if (!(await requireActiveAdmin())) redirect("/admin/login");

  const [{ settings, ready }, pixEnabled] = await Promise.all([
    getStoreSettings(await createClient()),
    isPixEnabled(),
  ]);
  const hasMpToken = Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN);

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

      {!hasMpToken && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          O Mercado Pago ainda não está conectado (falta o MERCADOPAGO_ACCESS_TOKEN no Vercel): o
          checkout não consegue receber pagamentos.
        </div>
      )}

      {hasMpToken && !pixEnabled && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Pix desativado no Mercado Pago:</strong> a conta conectada não tem chave Pix
          cadastrada, então o Mercado Pago não gera o QR Code. Cadastre uma chave Pix no app do
          Mercado Pago (Seu perfil → Chaves Pix). Enquanto isso, quem escolher Pix no checkout é
          avisado para pagar com cartão ou boleto.
        </div>
      )}

      <PaymentSettingsForm initial={settings} disabled={!ready} />
    </div>
  );
}
