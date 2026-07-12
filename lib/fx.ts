import "server-only";
import { prisma } from "./prisma";
import { BASE_CURRENCY } from "./constants";

// Offizielle täglichen Referenzkurse der EZB – kostenlos, ohne API-Key, Basis EUR.
const ECB_DAILY_URL =
  "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";

export interface FxRates {
  // Fremdwährung pro 1 EUR (EZB-Konvention). EUR ist implizit immer 1.
  rates: Map<string, number>;
  stale: boolean; // true = Fallback auf alten Cache (Abruf fehlgeschlagen o. Ä.)
  fetchedAt: Date | null;
}

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

function isSameDay(a: Date, b: Date): boolean {
  return dateKey(a) === dateKey(b);
}

/** EZB-XML sehr schlank parsen: alle <Cube currency="XXX" rate="1.23"/>-Einträge. */
function parseEcbXml(xml: string): Map<string, number> {
  const rates = new Map<string, number>();
  const re = /currency=['"]([A-Z]{3})['"]\s+rate=['"]([0-9.]+)['"]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    const rate = Number(m[2]);
    if (Number.isFinite(rate) && rate > 0) rates.set(m[1], rate);
  }
  return rates;
}

/**
 * Tagesaktuelle Wechselkurse (EUR-Basis) mit Tages-Cache in SQLite.
 * Es wird maximal einmal pro Tag ein einziger Abruf gemacht (alle Währungen).
 * Bei Fehlern werden die zuletzt gespeicherten Kurse verwendet (stale).
 */
export async function getRatesToEur(): Promise<FxRates> {
  const cached = await prisma.fxRate.findMany();
  const newest = cached.reduce<Date | null>(
    (acc, r) => (acc == null || r.fetchedAt > acc ? r.fetchedAt : acc),
    null,
  );

  // Cache ist von heute -> direkt verwenden, kein Abruf.
  if (newest && isSameDay(newest, new Date())) {
    return {
      rates: new Map(cached.map((r) => [r.currency, r.rate])),
      stale: false,
      fetchedAt: newest,
    };
  }

  try {
    const res = await fetch(ECB_DAILY_URL, { cache: "no-store" });
    if (!res.ok) throw new Error(`ECB HTTP ${res.status}`);
    const xml = await res.text();
    const parsed = parseEcbXml(xml);
    if (parsed.size === 0) throw new Error("ECB: keine Kurse geparst");

    const fetchedAt = new Date();
    // Alten Satz ersetzen (Währungen können theoretisch wegfallen).
    await prisma.$transaction([
      prisma.fxRate.deleteMany(),
      prisma.fxRate.createMany({
        data: [...parsed].map(([currency, rate]) => ({
          currency,
          rate,
          fetchedAt,
        })),
      }),
    ]);
    return { rates: parsed, stale: false, fetchedAt };
  } catch {
    // Fallback auf den (ggf. veralteten) Cache.
  }

  if (cached.length > 0) {
    return {
      rates: new Map(cached.map((r) => [r.currency, r.rate])),
      stale: true,
      fetchedAt: newest,
    };
  }
  // Nichts gespeichert und Abruf fehlgeschlagen: nur EUR ist umrechenbar.
  return { rates: new Map(), stale: true, fetchedAt: null };
}

/**
 * Betrag aus `currency` nach EUR umrechnen.
 * Rückgabe `null` = nicht umrechenbar (unbekannte Währung ohne Kurs).
 * Sonderfall GBp/GBX (britische Pence) -> als GBP/100 behandeln.
 */
export function convertToEur(
  amount: number,
  currency: string,
  rates: Map<string, number>,
): number | null {
  // Londoner Kurse kommen teils in Pence (GBp/GBX) -> in GBP normalisieren.
  if (currency === "GBp" || currency === "GBX") {
    const gbp = rates.get("GBP");
    return gbp ? amount / 100 / gbp : null;
  }

  const cur = currency.trim().toUpperCase();
  if (cur === BASE_CURRENCY) return amount;

  const rate = rates.get(cur);
  if (!rate) return null;
  return amount / rate;
}

/**
 * Verwendeter Umrechnungsfaktor Fremdwährung -> EUR (Wert von 1 Einheit in EUR),
 * für die Anzeige in der Portfolio-Tabelle. `null` = nicht ermittelbar.
 */
export function fxToEurFactor(
  currency: string,
  rates: Map<string, number>,
): number | null {
  return convertToEur(1, currency, rates);
}
