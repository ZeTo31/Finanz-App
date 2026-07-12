import { getTransactions } from "@/app/actions/transactions";
import { getAssetsWithQuotes } from "@/app/actions/assets";
import { getPortfolioHistory } from "@/lib/quotes";
import { SpendingPieChart, type SpendingSlice } from "@/app/components/SpendingPieChart";
import { PortfolioLineChart } from "@/app/components/PortfolioLineChart";
import { formatCurrency } from "@/lib/format";

// Enthält Live-Kurse -> nicht statisch cachen.
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [transactions, assets] = await Promise.all([
    getTransactions(),
    getAssetsWithQuotes(),
  ]);

  // Cashflow-Saldo (all-time).
  const income = transactions
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + t.amount, 0);
  const expense = transactions
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + t.amount, 0);
  const cashflowBalance = income - expense;

  // Portfolio-Wert.
  const portfolioValue = assets.reduce((s, a) => s + (a.currentValue ?? 0), 0);

  const netWorth = cashflowBalance + portfolioValue;

  // Ausgaben nach Kategorie.
  const byCategory = new Map<string, number>();
  for (const t of transactions) {
    if (t.type === "expense") {
      byCategory.set(t.category, (byCategory.get(t.category) ?? 0) + t.amount);
    }
  }
  const spending: SpendingSlice[] = [...byCategory.entries()]
    .map(([category, value]) => ({ category, value }))
    .sort((a, b) => b.value - a.value);

  const history = await getPortfolioHistory(
    assets.map((a) => ({
      symbol: a.symbol,
      shares: a.shares,
      currency: a.originalCurrency,
    })),
    6,
  );

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card">
          <p className="muted text-xs">Net Worth</p>
          <p className="mt-1 text-2xl font-bold">{formatCurrency(netWorth)}</p>
        </div>
        <div className="card">
          <p className="muted text-xs">Cashflow-Saldo</p>
          <p
            className={`mt-1 text-2xl font-bold ${
              cashflowBalance >= 0 ? "text-green-500" : "text-red-500"
            }`}
          >
            {formatCurrency(cashflowBalance)}
          </p>
        </div>
        <div className="card">
          <p className="muted text-xs">Portfolio-Wert</p>
          <p className="mt-1 text-2xl font-bold">{formatCurrency(portfolioValue)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-2 text-lg font-semibold">Ausgaben nach Kategorie</h2>
          <SpendingPieChart data={spending} />
        </div>
        <div className="card">
          <h2 className="mb-2 text-lg font-semibold">Portfolio-Wertentwicklung</h2>
          <PortfolioLineChart data={history} />
        </div>
      </div>
    </div>
  );
}
