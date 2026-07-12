import { getAssetsWithQuotes, deleteAsset } from "@/app/actions/assets";
import { AssetForm } from "@/app/components/AssetForm";
import { DeleteButton } from "@/app/components/DeleteButton";
import {
  formatCurrency,
  formatPercent,
  formatOriginal,
  formatRate,
} from "@/lib/format";

// Kurse werden bei jedem Aufruf via Tages-Cache geprüft -> nicht statisch cachen.
export const dynamic = "force-dynamic";

export default async function PortfolioPage() {
  const assets = await getAssetsWithQuotes();

  const totalValue = assets.reduce((sum, a) => sum + (a.currentValue ?? 0), 0);
  const totalCost = assets.reduce((sum, a) => sum + a.cost, 0);
  const totalGain = totalValue - totalCost;
  const totalGainPct = totalCost !== 0 ? (totalGain / totalCost) * 100 : 0;

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Portfolio</h1>

      <AssetForm />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="card">
          <p className="muted text-xs">Aktueller Wert</p>
          <p className="mt-1 text-xl font-semibold">{formatCurrency(totalValue)}</p>
        </div>
        <div className="card">
          <p className="muted text-xs">Einstand</p>
          <p className="mt-1 text-xl font-semibold">{formatCurrency(totalCost)}</p>
        </div>
        <div className="card">
          <p className="muted text-xs">G/V gesamt</p>
          <p
            className={`mt-1 text-xl font-semibold ${
              totalGain >= 0 ? "text-green-500" : "text-red-500"
            }`}
          >
            {formatCurrency(totalGain)}{" "}
            <span className="text-sm">({formatPercent(totalGainPct)})</span>
          </p>
        </div>
      </div>

      <div className="card overflow-x-auto p-0">
        {assets.length === 0 ? (
          <p className="muted p-8 text-center text-sm">
            Noch keine Assets. Füge oben deine erste Position hinzu.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr
                className="muted border-b text-left text-xs"
                style={{ borderColor: "var(--border)" }}
              >
                <th className="p-3 font-medium">Ticker</th>
                <th className="p-3 text-right font-medium">Anzahl</th>
                <th className="p-3 text-right font-medium">Kauf</th>
                <th className="p-3 text-right font-medium">Währung</th>
                <th className="p-3 text-right font-medium">Orig.-Kurs</th>
                <th className="p-3 text-right font-medium">Wechselkurs</th>
                <th className="p-3 text-right font-medium">Kurs (€)</th>
                <th className="p-3 text-right font-medium">Wert (€)</th>
                <th className="p-3 text-right font-medium">G/V (€)</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {assets.map((a) => (
                <tr
                  key={a.id}
                  className="border-b last:border-0"
                  style={{ borderColor: "var(--border)" }}
                >
                  <td className="p-3 font-semibold">
                    {a.symbol}
                    {a.stale && (
                      <span
                        className="muted ml-1 text-[10px]"
                        title="Kurs veraltet oder nicht ermittelbar"
                      >
                        ⚠
                      </span>
                    )}
                  </td>
                  <td className="p-3 text-right tabular-nums">{a.shares}</td>
                  <td className="p-3 text-right tabular-nums">
                    {formatOriginal(a.buyPrice, a.originalCurrency)}
                  </td>
                  <td className="p-3 text-right">{a.originalCurrency}</td>
                  <td className="p-3 text-right tabular-nums">
                    {a.originalPrice != null
                      ? formatOriginal(a.originalPrice, a.originalCurrency)
                      : "n/a"}
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    {a.originalCurrency.toUpperCase() === "EUR"
                      ? "—"
                      : a.fxRate != null
                        ? formatRate(a.fxRate)
                        : "n/a"}
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    {a.price != null ? formatCurrency(a.price) : "n/a"}
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    {a.currentValue != null ? formatCurrency(a.currentValue) : "n/a"}
                  </td>
                  <td
                    className={`p-3 text-right tabular-nums ${
                      a.gain == null
                        ? "muted"
                        : a.gain >= 0
                          ? "text-green-500"
                          : "text-red-500"
                    }`}
                  >
                    {a.gain != null ? (
                      <>
                        {formatCurrency(a.gain)}
                        <span className="block text-xs">
                          {a.gainPct != null ? formatPercent(a.gainPct) : ""}
                        </span>
                      </>
                    ) : (
                      "n/a"
                    )}
                  </td>
                  <td className="p-3 text-right">
                    <DeleteButton id={a.id} action={deleteAsset} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
