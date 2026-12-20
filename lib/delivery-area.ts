/*
 * Área de entrega da loja. Para atender outra cidade, acrescente o nome aqui:
 * o checkout e o pedido manual passam a oferecê-la automaticamente.
 */

export const DELIVERY_STATE = "PA";

export const DELIVERY_CITIES = ["Belém", "Ananindeua"] as const;

export const DEFAULT_CITY = DELIVERY_CITIES[0];

/** DDD usado nos exemplos de telefone dos formulários. */
export const PHONE_EXAMPLE = "91999999999";

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/** Nome oficial da cidade atendida (com acento), ou null se estiver fora da área. */
export function deliveryCity(value: string): (typeof DELIVERY_CITIES)[number] | null {
  const n = normalize(value);
  return DELIVERY_CITIES.find((c) => normalize(c) === n) ?? null;
}

export const DELIVERY_AREA_LABEL = `${DELIVERY_CITIES.join(" e ")} (${DELIVERY_STATE})`;
