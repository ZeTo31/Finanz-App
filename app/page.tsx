import { getTransactions } from "@/app/actions/transactions";
import { getAssetsWithQuotes } from "@/app/actions/assets";
import { getPortfolioHistory } from "@/lib/quotes";
import { SpendingPieChart, type SpendingSlice } from "@/app/components/SpendingPieChart";
import { PortfolioLineChart } from "@/app/components/PortfolioLineChart";
import { formatCurrency, formatPercent } from "@/lib/format";

// Enthält Live-Kurse -> nicht statisch cachen.
export const dynamic = "force-dynamic";

// Dezente, einfarbige Inline-SVG-Icons (keine externe Bibliothek). Erben die
// Textfarbe über `currentColor` und werden gedämpft dargestellt.
const iconProps = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function IconNetWorth() {
  return (
    <svg {...iconProps}>
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M3 10h18" />
      <circle cx="16.5" cy="14.5" r="1" />
    </svg>
  );
}

function IconCashflow() {
  return (
    <svg {...iconProps}>
      <path d="M7 4v13" />
      <path d="M4 14l3 3 3-3" />
      <path d="M17 20V7" />
      <path d="M20 10l-3-3-3 3" />
    </svg>
  );
}

function IconPortfolio() {
  return (
    <svg {...iconProps}>
      <path d="M3 3v18h18" />
      <path d="M7 15l4-4 3 3 5-6" />
    </svg>
  );
}

function IconGain() {
  return (
    <svg {...iconProps}>
      <path d="M3 17l6-6 4 4 7-7" />
      <path d="M17 8h4v4" />
    </svg>
  );
}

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

  // Portfolio G/V (identische Formel wie auf der Portfolio-Seite).
  const totalCost = assets.reduce((s, a) => s + a.cost, 0);
  const totalGain = portfolioValue - totalCost;
  const totalGainPct = totalCost !== 0 ? (totalGain / totalCost) * 100 : 0;
  const assetCount = assets.length;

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

      {/* Obere Reihe: die drei wichtigsten Kennzahlen als große Karten. */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card">
          <div className="flex items-start justify-between">
            <p className="stat-label">Net Worth</p>
            <span className="muted">
              <IconNetWorth />
            </span>
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums">
            {formatCurrency(netWorth)}
          </p>
        </div>
        <div className="card">
          <div className="flex items-start justify-between">
            <p className="stat-label">Cashflow-Saldo</p>
            <span className="muted">
              <IconCashflow />
            </span>
          </div>
          <p
            className={`mt-2 text-3xl font-bold tabular-nums ${
              cashflowBalance >= 0 ? "text-pos" : "text-neg"
            }`}
          >
            {formatCurrency(cashflowBalance)}
          </p>
        </div>
        <div className="card">
          <div className="flex items-start justify-between">
            <p className="stat-label">Portfolio-Wert</p>
            <span className="muted">
              <IconPortfolio />
            </span>
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums">
            {formatCurrency(portfolioValue)}
          </p>
        </div>
      </div>

      {/* Zweite Reihe: vier gleich große, kompakte KPI-Karten. */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="card card-kpi card-accent">
          <div className="flex items-start justify-between">
            <p className="stat-label">Portfolio G/V</p>
            <span className="muted">
              <IconGain />
            </span>
          </div>
          <p
            className={`mt-2 text-2xl font-semibold tabular-nums ${
              totalGain >= 0 ? "text-pos" : "text-neg"
            }`}
          >
            {formatCurrency(totalGain)}
          </p>
          <p className="muted mt-0.5 text-xs tabular-nums">
            {formatPercent(totalGainPct)}
          </p>
        </div>
        <div className="card card-kpi">
          <p className="stat-label">Assets</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{assetCount}</p>
          <p className="muted mt-0.5 text-xs">Positionen</p>
        </div>
        <div className="card card-kpi">
          <p className="stat-label">Einnahmen</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {formatCurrency(income)}
          </p>
          <p className="muted mt-0.5 text-xs">gesamt</p>
        </div>
        <div className="card card-kpi">
          <p className="stat-label">Ausgaben</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {formatCurrency(expense)}
          </p>
          <p className="muted mt-0.5 text-xs">gesamt</p>
        </div>
      </div>

      {/* Diagramme: einheitliche Titel, Abstände und Höhe. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-4 text-base font-semibold">Ausgaben nach Kategorie</h2>
          <SpendingPieChart data={spending} />
        </div>
        <div className="card">
          <h2 className="mb-4 text-base font-semibold">Portfolio-Wertentwicklung</h2>
          <PortfolioLineChart data={history} />
        </div>
      </div>
    </div>
  );
}
