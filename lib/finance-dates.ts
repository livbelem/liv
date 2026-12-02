const TZ = "America/Sao_Paulo";

/** Data de hoje (YYYY-MM-DD) no fuso de São Paulo. */
export function todaySP(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: TZ });
}

/** Converte um instante (ISO) para a data (YYYY-MM-DD) em São Paulo. */
export function toDateSP(iso: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

export function addMonths(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)
  ).getUTCDate();
  const day = Math.min(d, lastDay);
  return `${target.getUTCFullYear()}-${String(target.getUTCMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function startOfMonth(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

export function endOfMonth(isoDate: string): string {
  return addDays(addMonths(startOfMonth(isoDate), 1), -1);
}

/** Limites de instante para um intervalo de datas em horário de Brasília (UTC-3, sem horário de verão). */
export function rangeBounds(from: string, to: string) {
  return {
    start: `${from}T00:00:00-03:00`,
    end: `${to}T23:59:59.999-03:00`,
  };
}

export function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.round((b - a) / 86400000) + 1;
}

export type PeriodPreset = "mes" | "mes-passado" | "7d" | "30d" | "ano";

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
  mes: "Este mês",
  "mes-passado": "Mês passado",
  "7d": "Últimos 7 dias",
  "30d": "Últimos 30 dias",
  ano: "Este ano",
};

export function presetRange(preset: PeriodPreset): { from: string; to: string } {
  const today = todaySP();
  switch (preset) {
    case "mes":
      return { from: startOfMonth(today), to: today };
    case "mes-passado": {
      const lastMonth = addMonths(startOfMonth(today), -1);
      return { from: lastMonth, to: endOfMonth(lastMonth) };
    }
    case "7d":
      return { from: addDays(today, -6), to: today };
    case "30d":
      return { from: addDays(today, -29), to: today };
    case "ano":
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
  }
}

/** Período imediatamente anterior, com a mesma duração. */
export function previousRange(from: string, to: string) {
  const length = daysBetween(from, to);
  return { from: addDays(from, -length), to: addDays(from, -1) };
}
