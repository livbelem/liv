import { MercadoPagoConfig, Preference, Payment } from "mercadopago";

function getClient() {
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!accessToken) {
    throw new Error("MERCADOPAGO_ACCESS_TOKEN não configurado.");
  }
  return new MercadoPagoConfig({ accessToken });
}

export function getPreferenceClient() {
  return new Preference(getClient());
}

export function getPaymentClient() {
  return new Payment(getClient());
}

// resultado guardado por alguns minutos para não consultar o MP a cada compra
let pixCheck: { enabled: boolean; at: number } | null = null;
const PIX_CHECK_TTL = 10 * 60 * 1000;

/**
 * O Mercado Pago só oferece Pix se a conta vendedora tiver chave Pix cadastrada.
 * Sem ela, um pagamento "só Pix" abre sem QR Code: o checkout usa isto para
 * avisar o cliente em vez de mandá-lo para uma página sem como pagar.
 * Em caso de falha na consulta, não bloqueia (true).
 */
export async function isPixEnabled(): Promise<boolean> {
  if (pixCheck && Date.now() - pixCheck.at < PIX_CHECK_TTL) return pixCheck.enabled;
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!accessToken) return false;
  try {
    const res = await fetch("https://api.mercadopago.com/v1/payment_methods", {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return true;
    const methods = (await res.json()) as { id: string; status: string }[];
    const enabled = methods.some((m) => m.id === "pix" && m.status === "active");
    pixCheck = { enabled, at: Date.now() };
    return enabled;
  } catch {
    return true;
  }
}
