"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Copy, CreditCard, Loader2, QrCode, ShieldCheck, TimerOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBRL } from "@/lib/format";
import { useCart } from "@/store/cart";
import {
  payOrderWithCard,
  payOrderWithPix,
  refreshOrderPayment,
  type PixData,
} from "@/app/(store)/checkout/payment-actions";

interface OrderView {
  id: string;
  number: number;
  email: string;
  cpf: string | null;
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  option: "pix" | "cartao";
  cancelled: boolean;
  items: { name: string; size: string; color: string; quantity: number; unitPrice: number }[];
}

interface Props {
  order: OrderView;
  maxInstallments: number;
  /** parcelas sem juros da faixa do Painel → Pagamentos (1 = nenhuma) */
  interestFreeInstallments: number;
  pixDiscountPercent: number;
  publicKey: string;
}

// cores da identidade LIV (app/globals.css)
const LIV = {
  brown: "#482e22",
  wine: "#4d1e1e",
  tan: "#d7c1ad",
  cream: "#ede4d9",
  background: "#fdfbf8",
  text: "#33211a",
  border: "#e6dccc",
};

export function PaymentStep({
  order,
  maxInstallments,
  interestFreeInstallments,
  pixDiscountPercent,
  publicKey,
}: Props) {
  const router = useRouter();
  const clearCart = useCart((s) => s.clear);

  const goToSuccess = useCallback(() => {
    clearCart();
    router.replace(`/checkout/sucesso?pedido=${order.id}`);
  }, [clearCart, order.id, router]);

  const goToPending = useCallback(() => {
    clearCart();
    router.replace(`/checkout/pendente?pedido=${order.id}`);
  }, [clearCart, order.id, router]);

  if (order.cancelled) {
    return (
      <Shell order={order} pixDiscountPercent={pixDiscountPercent}>
        <CancelledNotice />
      </Shell>
    );
  }

  return (
    <Shell order={order} pixDiscountPercent={pixDiscountPercent}>
      {order.option === "pix" ? (
        <PixPanel orderId={order.id} onApproved={goToSuccess} />
      ) : (
        <div className="space-y-5">
          <h2 className="flex items-center gap-2 font-heading text-xl">
            <CreditCard className="size-5 text-[color:var(--liv-brown)]" /> Cartão de crédito
          </h2>
          <CardPanel
            order={order}
            publicKey={publicKey}
            maxInstallments={maxInstallments}
            interestFreeInstallments={interestFreeInstallments}
            onApproved={goToSuccess}
            onPending={goToPending}
          />
        </div>
      )}
    </Shell>
  );
}

// ---------------------------------------------------------------- layout

function Shell({
  order,
  pixDiscountPercent,
  children,
}: {
  order: OrderView;
  pixDiscountPercent: number;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Steps />
      <h1 className="mt-6 font-heading text-3xl">Pagamento</h1>
      <p className="mt-1 text-sm text-muted-foreground">Pedido #{order.number}</p>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_320px]">
        <section className="rounded-lg border border-border bg-background p-5 sm:p-6">{children}</section>

        <aside className="h-fit space-y-4 rounded-lg border border-border p-6">
          <h2 className="font-heading text-lg">Resumo do pedido</h2>
          <ul className="space-y-2 text-sm">
            {order.items.map((item, idx) => (
              <li key={idx} className="flex justify-between gap-2">
                <span className="text-muted-foreground">
                  {item.quantity}x {item.name} ({item.size}/{item.color})
                </span>
                <span className="shrink-0">{formatBRL(item.unitPrice * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="space-y-1 border-t border-border pt-3 text-sm">
            <Row label="Subtotal" value={formatBRL(order.subtotal)} />
            <Row label="Frete" value={order.shipping === 0 ? "Grátis" : formatBRL(order.shipping)} />
            {order.discount > 0 && (
              <div className="flex justify-between text-[color:var(--liv-wine)]">
                <span>Desconto Pix{pixDiscountPercent > 0 ? ` (${pixDiscountPercent}%)` : ""}</span>
                <span>-{formatBRL(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between pt-1 text-base font-medium">
              <span>Total</span>
              <span>{formatBRL(order.total)}</span>
            </div>
          </div>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="size-4 shrink-0 text-[color:var(--liv-brown)]" />
            Pagamento seguro. Seus dados de cartão são criptografados e não ficam salvos na loja.
          </p>
        </aside>
      </div>
    </div>
  );
}

function Steps() {
  return (
    <ol className="flex items-center gap-3 text-xs uppercase tracking-wider">
      <li className="flex items-center gap-2 text-muted-foreground">
        <span className="flex size-6 items-center justify-center rounded-full bg-[color:var(--liv-tan)] text-[color:var(--liv-brown)]">
          <Check className="size-3.5" />
        </span>
        Seus dados
      </li>
      <li aria-hidden className="h-px w-8 bg-border" />
      <li className="flex items-center gap-2 font-medium text-[color:var(--liv-brown)]">
        <span className="flex size-6 items-center justify-center rounded-full bg-[color:var(--liv-brown)] text-[color:var(--liv-cream)]">
          2
        </span>
        Pagamento
      </li>
    </ol>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span>{value}</span>
    </div>
  );
}

function CancelledNotice({ text }: { text?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center">
      <TimerOff className="size-12 text-[color:var(--liv-tan)]" strokeWidth={1.25} />
      <h2 className="font-heading text-xl">Este pagamento expirou</h2>
      <p className="max-w-sm text-sm text-muted-foreground">
        {text ?? "Nenhum valor foi cobrado. Seus itens continuam na sacola para você finalizar de novo."}
      </p>
      <Button asChild className="mt-2">
        <Link href="/checkout">Finalizar de novo</Link>
      </Button>
    </div>
  );
}

function CopyField({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success("Código copiado!");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Não foi possível copiar. Selecione o código e copie manualmente.");
    }
  }
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <div className="flex gap-2">
        <input
          readOnly
          value={value}
          onFocus={(e) => e.currentTarget.select()}
          className="h-10 min-w-0 flex-1 truncate rounded-md border border-input bg-muted/40 px-3 font-mono text-xs"
        />
        <Button type="button" onClick={copy} className="h-10 shrink-0 px-4">
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? "Copiado" : "Copiar"}
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Pix

function useCountdown(expiresAt: string | null) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!expiresAt) return;
    const end = Date.parse(expiresAt);
    const tick = () => setLeft(Math.max(0, Math.floor((end - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [expiresAt]);
  return left;
}

function PixPanel({ orderId, onApproved }: { orderId: string; onApproved: () => void }) {
  const [pix, setPix] = useState<PixData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [loading, setLoading] = useState(true);
  const started = useRef(false);
  const left = useCountdown(pix?.expiresAt ?? null);

  const generate = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await payOrderWithPix(orderId);
    setLoading(false);
    if (!res.ok) return setError(res.error);
    if (res.status === "approved") return onApproved();
    if (res.pix) setPix(res.pix);
  }, [orderId, onApproved]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    generate().catch(() => {
      setLoading(false);
      setError("Erro inesperado ao gerar o Pix. Tente novamente.");
    });
  }, [generate]);

  const isExpired = expired || left === 0;

  // confere o pagamento a cada 4s enquanto o QR está na tela
  useEffect(() => {
    if (!pix || isExpired) return;
    let stop = false;
    const t = setInterval(async () => {
      try {
        const { status } = await refreshOrderPayment(orderId);
        if (stop) return;
        if (status === "approved") {
          clearInterval(t);
          onApproved();
        } else if (status === "cancelled") {
          clearInterval(t);
          setExpired(true);
        }
      } catch {
        // rede instável: tenta de novo no próximo ciclo
      }
    }, 4000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [pix, isExpired, orderId, onApproved]);

  // pagou no último segundo: uma conferência final quando o QR expira
  useEffect(() => {
    if (!pix || !isExpired) return;
    refreshOrderPayment(orderId)
      .then(({ status }) => {
        if (status === "approved") onApproved();
      })
      .catch(() => {});
  }, [pix, isExpired, orderId, onApproved]);

  if (isExpired) return <CancelledNotice />;

  if (loading) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-sm text-muted-foreground">
        <Loader2 className="size-8 animate-spin text-[color:var(--liv-brown)]" />
        Gerando seu QR Code Pix...
      </div>
    );
  }

  if (error || !pix) {
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-center">
        <QrCode className="size-12 text-[color:var(--liv-tan)]" strokeWidth={1.25} />
        <p className="max-w-sm text-sm text-muted-foreground">{error ?? "Não foi possível gerar o Pix."}</p>
        <div className="flex gap-3">
          <Button variant="outline" asChild>
            <Link href="/checkout">Escolher outra forma</Link>
          </Button>
          <Button onClick={generate}>Tentar de novo</Button>
        </div>
      </div>
    );
  }

  const mm = left !== null ? String(Math.floor(left / 60)).padStart(2, "0") : "--";
  const ss = left !== null ? String(left % 60).padStart(2, "0") : "--";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-heading text-xl">
          <QrCode className="size-5 text-[color:var(--liv-brown)]" /> Pague com Pix
        </h2>
        <span className="rounded-full bg-[color:var(--liv-cream)] px-3 py-1 text-xs font-medium tabular-nums text-[color:var(--liv-brown)]">
          expira em {mm}:{ss}
        </span>
      </div>

      <div className="grid items-center gap-6 sm:grid-cols-[220px_1fr]">
        <div className="mx-auto rounded-xl border border-border bg-white p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`data:image/png;base64,${pix.qrCodeBase64}`}
            alt="QR Code Pix para pagamento"
            width={196}
            height={196}
            className="size-[196px] [image-rendering:pixelated]"
          />
        </div>
        <ol className="space-y-2 text-sm text-muted-foreground">
          <li>1. Abra o app do seu banco e escolha <strong className="text-foreground">Pix</strong>.</li>
          <li>2. Escaneie o QR Code ou use o <strong className="text-foreground">Pix Copia e Cola</strong>.</li>
          <li>3. Confirme o pagamento. Esta página atualiza sozinha.</li>
        </ol>
      </div>

      <CopyField value={pix.qrCode} label="Pix Copia e Cola" />

      <p className="flex items-center justify-center gap-2 rounded-md bg-muted/50 py-3 text-xs text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" /> Aguardando a confirmação do pagamento...
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- Cartão

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    MercadoPago?: any;
  }
}

const SDK_URL = "https://sdk.mercadopago.com/js/v2";

function loadMercadoPagoSdk(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject();
  if (window.MercadoPago) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>(`script[src="${SDK_URL}"]`);
    if (!script) {
      script = document.createElement("script");
      script.src = SDK_URL;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener("error", () => reject(new Error("sdk")), { once: true });
  });
}

interface PayerCost {
  installments: number;
  installmentAmount: number;
  totalAmount: number;
  rate: number;
}

interface CardMethod {
  id: string;
  issuerId?: string;
}

/** Opções de parcelas antes do cartão ser digitado (condições do Painel → Pagamentos). */
function previewOptions(total: number, max: number, interestFree: number) {
  const free = Math.min(Math.max(interestFree, 1), max);
  return Array.from({ length: max }, (_, k) => {
    const n = k + 1;
    if (n === 1) return { n, label: `1x de ${formatBRL(total)} à vista` };
    if (n <= free) return { n, label: `${n}x de ${formatBRL(Math.round((total / n) * 100) / 100)} sem juros` };
    return { n, label: `${n}x com juros do cartão (valor exato após digitar o cartão)` };
  });
}

const FIELD_STYLE = {
  fontSize: "16px",
  color: LIV.text,
  placeholderColor: "#a8968a",
};

function CardPanel({
  order,
  publicKey,
  maxInstallments,
  interestFreeInstallments,
  onApproved,
  onPending,
}: {
  order: OrderView;
  publicKey: string;
  maxInstallments: number;
  interestFreeInstallments: number;
  onApproved: () => void;
  onPending: () => void;
}) {
  const id = `liv-card-${order.id.slice(0, 8)}`;
  const mpRef = useRef<any>(null);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [method, setMethod] = useState<CardMethod | null>(null);
  const [payerCosts, setPayerCosts] = useState<PayerCost[] | null>(null);
  const [installments, setInstallments] = useState(1);
  const [holder, setHolder] = useState("");
  const [cpf, setCpf] = useState(order.cpf ?? "");

  // campos seguros do Mercado Pago (número, validade e CVV) dentro do formulário da LIV
  useEffect(() => {
    if (!publicKey) return;
    let cancelled = false;
    const elements: any[] = [];

    loadMercadoPagoSdk()
      .then(() => {
        if (cancelled) return;
        const mp = new window.MercadoPago(publicKey, { locale: "pt-BR" });
        mpRef.current = mp;
        const number = mp.fields
          .create("cardNumber", { placeholder: "0000 0000 0000 0000", style: FIELD_STYLE })
          .mount(`${id}-number`);
        const expiration = mp.fields
          .create("expirationDate", { placeholder: "MM/AA", style: FIELD_STYLE })
          .mount(`${id}-exp`);
        const cvv = mp.fields
          .create("securityCode", { placeholder: "123", style: FIELD_STYLE })
          .mount(`${id}-cvv`);
        elements.push(number, expiration, cvv);

        number.on("ready", () => {
          if (!cancelled) setReady(true);
        });

        number.on("binChange", async ({ bin }: { bin?: string }) => {
          if (cancelled) return;
          if (!bin) {
            setMethod(null);
            setPayerCosts(null);
            return;
          }
          try {
            const { results } = await mp.getPaymentMethods({ bin });
            const pm = results?.[0];
            if (!pm) return;
            let issuerId: string | undefined = pm.issuer?.id ? String(pm.issuer.id) : undefined;
            if (pm.additional_info_needed?.includes("issuer_id")) {
              const issuers = await mp.getIssuers({ paymentMethodId: pm.id, bin });
              issuerId = issuers?.[0]?.id ? String(issuers[0].id) : issuerId;
            }
            const securityCode = pm.settings?.[0]?.security_code;
            if (securityCode) cvv.update({ settings: securityCode });
            const res = await mp.getInstallments({
              amount: String(order.total),
              bin,
              paymentTypeId: "credit_card",
            });
            const costs: PayerCost[] = (res?.[0]?.payer_costs ?? [])
              .map((c: any) => ({
                installments: Number(c.installments),
                installmentAmount: Number(c.installment_amount),
                totalAmount: Number(c.total_amount),
                rate: Number(c.installment_rate ?? 0),
              }))
              .filter((c: PayerCost) => c.installments >= 1 && c.installments <= maxInstallments);
            if (cancelled) return;
            setMethod({ id: pm.id, issuerId });
            setPayerCosts(costs.length > 0 ? costs : null);
            setInstallments((current) => {
              const nums = costs.map((c) => c.installments);
              if (nums.length === 0 || nums.includes(current)) return current;
              return Math.max(...nums.filter((n) => n <= current), 1);
            });
          } catch (err) {
            console.error("Falha ao consultar o cartão", err);
          }
        });
      })
      .catch(() => {
        if (!cancelled) setLoadError("Não foi possível carregar o pagamento com cartão. Recarregue a página.");
      });

    return () => {
      cancelled = true;
      for (const el of elements) {
        try {
          el.unmount();
        } catch {
          // já desmontado
        }
      }
    };
  }, [publicKey, id, order.total, maxInstallments]);

  const options = payerCosts
    ? payerCosts.map((c) => ({
        n: c.installments,
        label:
          c.installments === 1
            ? `1x de ${formatBRL(c.totalAmount)} à vista`
            : `${c.installments}x de ${formatBRL(c.installmentAmount)}${
                c.rate === 0 ? " sem juros" : ` (total ${formatBRL(c.totalAmount)})`
              }`,
      }))
    : previewOptions(order.total, maxInstallments, interestFreeInstallments);
  const selectedCost = payerCosts?.find((c) => c.installments === installments);
  const payTotal = selectedCost?.totalAmount ?? order.total;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPayError(null);
    const mp = mpRef.current;
    const doc = cpf.replace(/\D/g, "");
    if (!mp || !ready) return;
    if (holder.trim().length < 3) return setPayError("Informe o nome como está no cartão.");
    if (doc.length !== 11) return setPayError("Informe o CPF do titular do cartão.");
    if (!method) return setPayError("Confira o número do cartão.");

    setSubmitting(true);
    try {
      const token = await mp.fields.createCardToken({
        cardholderName: holder.trim(),
        identificationType: "CPF",
        identificationNumber: doc,
      });
      if (!token?.id) throw new Error("token");
      const res = await payOrderWithCard(order.id, {
        token: token.id,
        payment_method_id: method.id,
        issuer_id: method.issuerId,
        installments,
        payer: { email: order.email, identification: { type: "CPF", number: doc } },
      });
      if (!res.ok) {
        setPayError(res.error);
        setSubmitting(false);
        return;
      }
      if (res.status === "approved") onApproved();
      else onPending();
    } catch (err) {
      console.error("Erro ao pagar com cartão", err);
      setPayError("Confira os dados do cartão (número, validade e código de segurança) e tente de novo.");
      setSubmitting(false);
    }
  }

  if (!publicKey) {
    return (
      <p className="py-6 text-sm text-destructive">
        Pagamento com cartão indisponível no momento. Use o Pix ou tente mais tarde.
      </p>
    );
  }
  if (loadError) return <p className="py-6 text-sm text-destructive">{loadError}</p>;

  const fieldBox =
    "h-11 rounded-md border border-input bg-white px-3 transition-colors focus-within:border-[color:var(--liv-brown)] focus-within:ring-2 focus-within:ring-[color:var(--liv-brown)]/15";

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor={`${id}-installments`} className="text-sm font-medium">
          Parcelas
        </label>
        <select
          id={`${id}-installments`}
          value={installments}
          onChange={(e) => setInstallments(Number(e.target.value))}
          className="h-11 w-full rounded-md border border-input bg-white px-3 text-base"
        >
          {options.map((o) => (
            <option key={o.n} value={o.n}>
              {o.label}
            </option>
          ))}
        </select>
        {!payerCosts && maxInstallments > 1 && (
          <p className="text-xs text-muted-foreground">
            Escolha agora; ao digitar o cartão mostramos o valor exato de cada parcela.
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <span className="text-sm font-medium">Número do cartão</span>
        <div id={`${id}-number`} className={fieldBox} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <span className="text-sm font-medium">Validade</span>
          <div id={`${id}-exp`} className={fieldBox} />
        </div>
        <div className="space-y-1.5">
          <span className="text-sm font-medium">Código de segurança</span>
          <div id={`${id}-cvv`} className={fieldBox} />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${id}-holder`} className="text-sm font-medium">
          Nome impresso no cartão
        </label>
        <input
          id={`${id}-holder`}
          value={holder}
          onChange={(e) => setHolder(e.target.value)}
          autoComplete="cc-name"
          placeholder="Como está no cartão"
          className="h-11 w-full rounded-md border border-input bg-white px-3 text-base outline-none focus:border-[color:var(--liv-brown)] focus:ring-2 focus:ring-[color:var(--liv-brown)]/15"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${id}-cpf`} className="text-sm font-medium">
          CPF do titular
        </label>
        <input
          id={`${id}-cpf`}
          value={cpf}
          onChange={(e) => setCpf(e.target.value)}
          inputMode="numeric"
          placeholder="000.000.000-00"
          className="h-11 w-full rounded-md border border-input bg-white px-3 text-base outline-none focus:border-[color:var(--liv-brown)] focus:ring-2 focus:ring-[color:var(--liv-brown)]/15"
        />
      </div>

      {payError && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {payError}
        </p>
      )}

      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={!ready || submitting}>
        {submitting ? (
          <>
            <Loader2 className="size-4 animate-spin" /> Processando...
          </>
        ) : !ready ? (
          <>
            <Loader2 className="size-4 animate-spin" /> Carregando pagamento seguro...
          </>
        ) : (
          <>
            <ShieldCheck className="size-4" /> Pagar {installments > 1 ? `${installments}x · ` : ""}
            {formatBRL(payTotal)}
          </>
        )}
      </Button>
    </form>
  );
}
