"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Copy, CreditCard, FileText, Loader2, QrCode, ShieldCheck, TimerOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useCart } from "@/store/cart";
import {
  payOrderWithBoleto,
  payOrderWithCard,
  payOrderWithPix,
  refreshOrderPayment,
  type BoletoData,
  type CardFormData,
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
  const [method, setMethod] = useState<"cartao" | "boleto">("cartao");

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
          <div role="tablist" aria-label="Forma de pagamento" className="grid grid-cols-2 gap-3">
            <MethodTab
              active={method === "cartao"}
              onClick={() => setMethod("cartao")}
              icon={<CreditCard className="size-4" />}
              label="Cartão de crédito"
            />
            <MethodTab
              active={method === "boleto"}
              onClick={() => setMethod("boleto")}
              icon={<FileText className="size-4" />}
              label="Boleto"
            />
          </div>
          {method === "cartao" ? (
            <CardPanel
              order={order}
              publicKey={publicKey}
              maxInstallments={maxInstallments}
              interestFreeInstallments={interestFreeInstallments}
              onApproved={goToSuccess}
              onPending={goToPending}
            />
          ) : (
            <BoletoPanel orderId={order.id} onGenerated={clearCart} />
          )}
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

function MethodTab({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition-colors",
        active
          ? "border-[color:var(--liv-brown)] bg-[color:var(--liv-brown)] text-[color:var(--liv-cream)]"
          : "border-border hover:border-foreground/30"
      )}
    >
      {icon}
      {label}
    </button>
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

// ---------------------------------------------------------------- Boleto

function BoletoPanel({ orderId, onGenerated }: { orderId: string; onGenerated: () => void }) {
  const [boleto, setBoleto] = useState<BoletoData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const res = await payOrderWithBoleto(orderId);
      if (!res.ok) return setError(res.error);
      if (res.status === "pending" && res.boleto) {
        setBoleto(res.boleto);
        onGenerated();
      }
    } catch {
      setError("Erro inesperado. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  if (!boleto) {
    return (
      <div className="space-y-4 py-2">
        <p className="text-sm text-muted-foreground">
          O boleto vence em até 3 dias úteis. A compensação leva até 2 dias úteis após o pagamento e o
          pedido é separado assim que for confirmado.
        </p>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button size="lg" className="w-full" onClick={generate} disabled={loading}>
          {loading ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />}
          {loading ? "Gerando boleto..." : "Gerar boleto"}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <h2 className="flex items-center gap-2 font-heading text-xl">
        <FileText className="size-5 text-[color:var(--liv-brown)]" /> Boleto gerado
      </h2>
      {boleto.digitableLine && <CopyField value={boleto.digitableLine} label="Linha digitável" />}
      <div className="flex flex-col gap-3 sm:flex-row">
        {boleto.url && (
          <Button asChild size="lg" className="flex-1">
            <a href={boleto.url} target="_blank" rel="noopener noreferrer">
              Abrir boleto para imprimir
            </a>
          </Button>
        )}
        <Button asChild size="lg" variant="outline" className="flex-1">
          <Link href={`/checkout/pendente?pedido=${orderId}`}>Concluir</Link>
        </Button>
      </div>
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

function InstallmentsInfo({
  total,
  maxInstallments,
  interestFree,
}: {
  total: number;
  maxInstallments: number;
  interestFree: number;
}) {
  if (maxInstallments <= 1) {
    return <p className="text-sm text-muted-foreground">Pagamento à vista no cartão.</p>;
  }
  const free = Math.min(interestFree, maxInstallments);
  return (
    <div className="rounded-lg bg-[color:var(--liv-cream)]/60 px-4 py-3 text-sm">
      <p className="font-medium text-[color:var(--liv-brown)]">
        {free > 1
          ? `Em até ${free}x de ${formatBRL(Math.round((total / free) * 100) / 100)} sem juros`
          : `${formatBRL(total)} à vista`}
        {maxInstallments > free && (
          <span className="font-normal text-muted-foreground">
            {" "}
            · ou até {maxInstallments}x com juros do cartão
          </span>
        )}
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Digite o número do cartão para escolher as parcelas.
      </p>
    </div>
  );
}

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
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const containerId = `liv-card-${order.id}`;

  useEffect(() => {
    if (!publicKey) return;
    let controller: any = null;
    let cancelled = false;

    loadMercadoPagoSdk()
      .then(async () => {
        if (cancelled) return;
        const mp = new window.MercadoPago(publicKey, { locale: "pt-BR" });
        controller = await mp.bricks().create("cardPayment", containerId, {
          initialization: {
            amount: order.total,
            payer: {
              email: order.email,
              ...(order.cpf && { identification: { type: "CPF", number: order.cpf } }),
            },
          },
          customization: {
            paymentMethods: { maxInstallments, minInstallments: 1 },
            visual: {
              hideFormTitle: true,
              texts: { formSubmit: `Pagar ${formatBRL(order.total)}` },
              style: {
                theme: "default",
                customVariables: {
                  baseColor: LIV.brown,
                  baseColorFirstVariant: LIV.wine,
                  baseColorSecondVariant: LIV.tan,
                  textPrimaryColor: LIV.text,
                  textSecondaryColor: "#7a6559",
                  buttonTextColor: LIV.cream,
                  formBackgroundColor: LIV.background,
                  inputBackgroundColor: "#ffffff",
                  outlinePrimaryColor: LIV.border,
                  outlineSecondaryColor: LIV.tan,
                  errorColor: "#b42318",
                  successColor: "#2f6b3a",
                  borderRadiusSmall: "6px",
                  borderRadiusMedium: "8px",
                  borderRadiusLarge: "8px",
                  formPadding: "0px",
                },
              },
            },
          },
          callbacks: {
            onReady: () => {
              if (!cancelled) setReady(true);
            },
            onError: (err: unknown) => {
              console.error("Erro no formulário de cartão", err);
            },
            onSubmit: (formData: CardFormData) =>
              new Promise<void>((resolve, reject) => {
                setPayError(null);
                payOrderWithCard(order.id, formData)
                  .then((res) => {
                    if (!res.ok) {
                      setPayError(res.error);
                      return reject();
                    }
                    resolve();
                    if (res.status === "approved") onApproved();
                    else onPending();
                  })
                  .catch(() => {
                    setPayError("Erro inesperado. Tente novamente.");
                    reject();
                  });
              }),
          },
        });
        if (cancelled) controller?.unmount?.();
      })
      .catch(() => {
        if (!cancelled) setError("Não foi possível carregar o pagamento com cartão. Recarregue a página.");
      });

    return () => {
      cancelled = true;
      try {
        controller?.unmount?.();
      } catch {
        // já desmontado
      }
    };
  }, [publicKey, containerId, order.id, order.total, order.email, order.cpf, maxInstallments, onApproved, onPending]);

  if (!publicKey) {
    return (
      <p className="py-6 text-sm text-destructive">
        Pagamento com cartão indisponível no momento. Use o boleto ou tente mais tarde.
      </p>
    );
  }
  if (error) return <p className="py-6 text-sm text-destructive">{error}</p>;

  return (
    <div className="space-y-3">
      <InstallmentsInfo
        total={order.total}
        maxInstallments={maxInstallments}
        interestFree={interestFreeInstallments}
      />
      {payError && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {payError}
        </p>
      )}
      {!ready && (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="size-5 animate-spin text-[color:var(--liv-brown)]" /> Carregando pagamento seguro...
        </div>
      )}
      <div id={containerId} />
    </div>
  );
}
