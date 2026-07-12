// Zentrale Konstanten für die App.

// Anzeige-/Basiswährung (Einzelwährung, keine FX-Umrechnung im MVP).
export const BASE_CURRENCY = "EUR";

export const TRANSACTION_TYPES = ["income", "expense"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

// Vordefinierte Kategorien mit fester Farbe (für konsistente Chart-Darstellung).
export const CATEGORIES = [
  "Gehalt",
  "Miete",
  "Essen",
  "Abo",
  "Transport",
  "Freizeit",
  "Gesundheit",
  "Sonstiges",
] as const;
export type Category = (typeof CATEGORIES)[number];

// Farbpalette (kategorie-stabil, funktioniert in Light & Dark).
export const CATEGORY_COLORS: Record<string, string> = {
  Gehalt: "#22c55e",
  Miete: "#ef4444",
  Essen: "#f59e0b",
  Abo: "#8b5cf6",
  Transport: "#3b82f6",
  Freizeit: "#ec4899",
  Gesundheit: "#14b8a6",
  Sonstiges: "#64748b",
};

// Deterministische Fallback-Farbe für unbekannte Kategorien.
const PALETTE = Object.values(CATEGORY_COLORS);
export function colorForCategory(category: string): string {
  if (CATEGORY_COLORS[category]) return CATEGORY_COLORS[category];
  let hash = 0;
  for (let i = 0; i < category.length; i++) {
    hash = (hash * 31 + category.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}
