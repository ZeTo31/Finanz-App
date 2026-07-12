import { BASE_CURRENCY } from "./constants";

// Währungsformatierung (deutsche Locale, Basiswährung).
export function formatCurrency(value: number, currency = BASE_CURRENCY): string {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency,
  }).format(value);
}

// Betrag in Originalwährung formatieren. Nicht-ISO-Codes (z.B. "GBp") würden
// Intl mit "currency"-Style zum Werfen bringen -> dann Dezimalzahl + Code.
export function formatOriginal(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("de-DE", { style: "currency", currency }).format(value);
  } catch {
    return `${new Intl.NumberFormat("de-DE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)} ${currency}`;
  }
}

// Wechselkurs (Faktor Originalwährung -> EUR) mit vier Nachkommastellen.
export function formatRate(value: number): string {
  return new Intl.NumberFormat("de-DE", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  }).format(value);
}

export function formatPercent(value: number): string {
  return new Intl.NumberFormat("de-DE", {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
    signDisplay: "exceptZero",
  }).format(value / 100);
}

// "2026-07" für <input type="month"> aus einem Date.
export function toMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

// Start-/Endgrenze (UTC-neutral, lokal) für einen Monat "YYYY-MM".
export function monthRange(monthKey: string): { start: Date; end: Date } {
  const [year, month] = monthKey.split("-").map(Number);
  const start = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const end = new Date(year, month, 1, 0, 0, 0, 0);
  return { start, end };
}
