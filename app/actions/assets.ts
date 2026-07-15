"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getQuote, getQuotes } from "@/lib/quotes";
import { getRatesToEur, convertToEur, fxToEurFactor } from "@/lib/fx";
import type { ActionState } from "./transactions";

const assetSchema = z.object({
  symbol: z
    .string()
    .min(1, "Ticker ist erforderlich")
    .max(12)
    .transform((s) => s.toUpperCase().trim()),
  shares: z.coerce.number().positive("Anzahl muss größer als 0 sein"),
  buyPrice: z.coerce.number().positive("Kaufpreis muss größer als 0 sein"),
  // Vom Nutzer gewählte Kaufwährung; bei ungültigem Wert Fallback auf EUR.
  buyCurrency: z.enum(["EUR", "USD"]).catch("EUR"),
});

export async function addAsset(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = assetSchema.safeParse({
    symbol: formData.get("symbol"),
    shares: formData.get("shares"),
    buyPrice: formData.get("buyPrice"),
    buyCurrency: formData.get("buyCurrency"),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Ungültige Eingabe" };
  }

  const { buyCurrency, ...rest } = parsed.data;

  // Live-Kurs holen, um den Tages-Cache vorzuwärmen (kein zusätzlicher
  // API-Verbrauch dank Tagesbudget). Die gespeicherte `currency` ist die vom
  // Nutzer gewählte Kaufwährung, in der `buyPrice` erfasst wurde.
  const quote = await getQuote(rest.symbol);

  // Ticker-Validierung: liefert Yahoo keinen Kurs (unbekanntes Symbol), wird
  // die Position nicht gespeichert.
  if (quote.price == null) {
    return {
      ok: false,
      error: "Ticker nicht gefunden. Bitte Symbol prüfen (z. B. P911.DE).",
    };
  }

  await prisma.asset.create({ data: { ...rest, currency: buyCurrency } });
  revalidatePath("/portfolio");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteAsset(id: string): Promise<void> {
  await prisma.asset.delete({ where: { id } });
  revalidatePath("/portfolio");
  revalidatePath("/");
}

export interface AssetWithQuote {
  id: string;
  symbol: string;
  shares: number;
  buyPrice: number; // in Kaufwährung
  currency: string; // Anzeige-/Basiswährung der Beträge (immer EUR)
  originalCurrency: string; // Kaufwährung des Assets (EUR/USD) – Bezug für buyPrice
  quoteCurrency: string; // Währung des Live-Kurses laut Yahoo (Bezug für originalPrice)
  originalPrice: number | null; // aktueller Kurs in quoteCurrency
  fxRate: number | null; // verwendeter Faktor Kaufwährung -> EUR (EUR = 1)
  price: number | null; // aktueller Kurs in EUR
  cost: number; // Einstandswert in EUR
  currentValue: number | null; // aktueller Wert in EUR
  gain: number | null; // G/V absolut in EUR
  gainPct: number | null; // G/V in %
  stale: boolean; // Kurs oder Wechselkurs veraltet / nicht ermittelbar
}

/**
 * Alle Assets inkl. aktuellem Kurs (Tages-Cache) und G/V-Berechnung – alle
 * Beträge in EUR. Kurs- und Kaufpreis-Umrechnung erfolgt über den
 * EZB-Tages-Wechselkurs; die Originalwährung stammt aus dem Asset (bei
 * Bestandsdaten aus Variante A ist das EUR, es findet also keine Umrechnung statt).
 */
export async function getAssetsWithQuotes(): Promise<AssetWithQuote[]> {
  const assets = await prisma.asset.findMany({ orderBy: { createdAt: "asc" } });
  const [quotes, fx] = await Promise.all([
    getQuotes(assets.map((a) => a.symbol)),
    getRatesToEur(),
  ]);

  return assets.map((a) => {
    const q = quotes.get(a.symbol.toUpperCase().trim());
    // Kaufwährung (Bezug für buyPrice) und Kurswährung von Yahoo (Bezug für den
    // Live-Kurs) sind entkoppelt: der Kaufpreis wird über die gewählte
    // Kaufwährung, der Live-Kurs über die tatsächliche Kurswährung umgerechnet.
    const originalCurrency = a.currency;
    const quoteCurrency = q?.currency ?? originalCurrency;
    const originalPrice = q?.price ?? null;
    const fxRate = fxToEurFactor(originalCurrency, fx.rates);

    const priceEur =
      originalPrice != null ? convertToEur(originalPrice, quoteCurrency, fx.rates) : null;
    const buyPriceEur = convertToEur(a.buyPrice, originalCurrency, fx.rates);

    // Fällt die Umrechnung des Kaufpreises aus (exotische Währung ohne Kurs),
    // wird der Rohwert genutzt und der Eintrag als "stale" markiert.
    const cost = a.shares * (buyPriceEur ?? a.buyPrice);
    const currentValue = priceEur != null ? a.shares * priceEur : null;
    const gain = currentValue != null ? currentValue - cost : null;
    const gainPct = gain != null && cost !== 0 ? (gain / cost) * 100 : null;

    // Für Nicht-EUR-Titel ist ein gültiger, aktueller Wechselkurs nötig.
    const fxMissing =
      originalCurrency.toUpperCase() !== "EUR" && (fx.stale || fxRate == null || buyPriceEur == null);

    return {
      id: a.id,
      symbol: a.symbol,
      shares: a.shares,
      buyPrice: a.buyPrice,
      currency: "EUR",
      originalCurrency,
      quoteCurrency,
      originalPrice,
      fxRate,
      price: priceEur,
      cost,
      currentValue,
      gain,
      gainPct,
      stale: (q?.stale ?? true) || fxMissing,
    };
  });
}
