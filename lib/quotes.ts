import "server-only";
import YahooFinance from "yahoo-finance2";
import { prisma } from "./prisma";
import { BASE_CURRENCY } from "./constants";
import { getRatesToEur, convertToEur } from "./fx";

// yahoo-finance2 v4 exportiert eine Klasse, die instanziiert werden muss.
const yahooFinance = new YahooFinance({ suppressNotices: ["yahooSurvey"] });

export interface Quote {
  symbol: string;
  price: number | null; // null = kein Kurs ermittelbar (z.B. ungültiger Ticker)
  currency: string;
  stale: boolean; // true = Fallback auf alten Cache oder gar kein Kurs
}

export interface HistoryPoint {
  date: string; // "YYYY-MM-DD"
  value: number;
}

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

function isSameDay(a: Date, b: Date): boolean {
  return dateKey(a) === dateKey(b);
}

/**
 * Aktuellen EOD-Kurs für ein Symbol holen – mit Tages-Cache.
 * Es wird pro Ticker maximal einmal am Tag ein API-Call gemacht.
 */
export async function getQuote(symbol: string): Promise<Quote> {
  const sym = symbol.toUpperCase().trim();

  const cached = await prisma.priceCache.findUnique({ where: { symbol: sym } });
  if (cached && isSameDay(cached.fetchedAt, new Date())) {
    return { symbol: sym, price: cached.price, currency: cached.currency, stale: false };
  }

  try {
    // yahoo-finance2 v4 hat stark überladene Typen -> auf die genutzten Felder casten.
    const q = (await yahooFinance.quote(sym)) as {
      regularMarketPrice?: number | null;
      currency?: string | null;
    } | null;
    const price = q?.regularMarketPrice ?? null;
    const currency = q?.currency ?? BASE_CURRENCY;
    if (price != null) {
      await prisma.priceCache.upsert({
        where: { symbol: sym },
        create: { symbol: sym, price, currency, fetchedAt: new Date() },
        update: { price, currency, fetchedAt: new Date() },
      });
      return { symbol: sym, price, currency, stale: false };
    }
  } catch {
    // Fällt unten auf den (ggf. veralteten) Cache zurück.
  }

  if (cached) {
    return { symbol: sym, price: cached.price, currency: cached.currency, stale: true };
  }
  return { symbol: sym, price: null, currency: BASE_CURRENCY, stale: true };
}

/** Mehrere Kurse effizient (dedupliziert) laden. */
export async function getQuotes(symbols: string[]): Promise<Map<string, Quote>> {
  const unique = [...new Set(symbols.map((s) => s.toUpperCase().trim()))];
  const entries = await Promise.all(
    unique.map(async (s) => [s, await getQuote(s)] as const),
  );
  return new Map(entries);
}

/**
 * Portfolio-Wertverlauf der letzten `months` Monate aus historischen
 * Schlusskursen rekonstruieren – auf Basis der AKTUELLEN Bestände, vollständig
 * in EUR. (Zukäufe/Verkäufe in der Vergangenheit werden bewusst nicht
 * abgebildet; historische Schlusskurse werden mit dem AKTUELLEN Tages-
 * Wechselkurs in EUR umgerechnet – kein historischer FX-Kurs.)
 */
export async function getPortfolioHistory(
  assets: { symbol: string; shares: number; currency?: string }[],
  months = 6,
): Promise<HistoryPoint[]> {
  if (assets.length === 0) return [];

  const period1 = new Date();
  period1.setMonth(period1.getMonth() - months);

  const { rates } = await getRatesToEur();

  // Bestände + Originalwährung je Symbol aggregieren.
  const sharesBySymbol = new Map<string, number>();
  const currencyBySymbol = new Map<string, string>();
  for (const a of assets) {
    const s = a.symbol.toUpperCase().trim();
    sharesBySymbol.set(s, (sharesBySymbol.get(s) ?? 0) + a.shares);
    if (a.currency) currencyBySymbol.set(s, a.currency);
  }

  // Pro Symbol tägliche Schlusskurse (bereits in EUR) als Map<dateKey, close>.
  const perSymbol = await Promise.all(
    [...sharesBySymbol.keys()].map(async (sym) => {
      const currency = currencyBySymbol.get(sym) ?? BASE_CURRENCY;
      try {
        const result = (await yahooFinance.chart(sym, {
          period1,
          interval: "1d",
        })) as { quotes: Array<{ date: Date | string | number | null; close: number | null }> };
        const map = new Map<string, number>();
        for (const q of result.quotes) {
          if (q.close != null && q.date) {
            const eur = convertToEur(q.close, currency, rates);
            if (eur != null) map.set(dateKey(new Date(q.date)), eur);
          }
        }
        return { sym, map };
      } catch {
        return { sym, map: new Map<string, number>() };
      }
    }),
  );

  // Vereinigung aller Handelstage.
  const allDates = new Set<string>();
  for (const { map } of perSymbol) for (const d of map.keys()) allDates.add(d);
  const sortedDates = [...allDates].sort();

  // Je Tag: Summe(shares * letzter bekannter Schlusskurs).
  const lastKnown = new Map<string, number>();
  const points: HistoryPoint[] = [];
  for (const d of sortedDates) {
    let total = 0;
    for (const { sym, map } of perSymbol) {
      const close = map.get(d);
      if (close != null) lastKnown.set(sym, close);
      const px = lastKnown.get(sym);
      if (px != null) total += px * (sharesBySymbol.get(sym) ?? 0);
    }
    points.push({ date: d, value: Math.round(total * 100) / 100 });
  }
  return points;
}
