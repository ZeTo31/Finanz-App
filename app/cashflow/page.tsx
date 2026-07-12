import { getTransactions, deleteTransaction } from "@/app/actions/transactions";
import { TransactionForm } from "@/app/components/TransactionForm";
import { MonthFilter } from "@/app/components/MonthFilter";
import { DeleteButton } from "@/app/components/DeleteButton";
import { formatCurrency, toMonthKey } from "@/lib/format";
import { colorForCategory } from "@/lib/constants";

export default async function CashflowPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month } = await searchParams;
  const activeMonth = month ?? toMonthKey(new Date());
  const transactions = await getTransactions(activeMonth);

  const income = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);
  const expense = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);
  const balance = income - expense;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Cashflow</h1>
        <MonthFilter value={activeMonth} />
      </div>

      <TransactionForm />

      <div className="grid grid-cols-3 gap-4">
        <div className="card">
          <p className="muted text-xs">Einnahmen</p>
          <p className="mt-1 text-xl font-semibold text-green-500">
            {formatCurrency(income)}
          </p>
        </div>
        <div className="card">
          <p className="muted text-xs">Ausgaben</p>
          <p className="mt-1 text-xl font-semibold text-red-500">
            {formatCurrency(expense)}
          </p>
        </div>
        <div className="card">
          <p className="muted text-xs">Saldo</p>
          <p
            className={`mt-1 text-xl font-semibold ${
              balance >= 0 ? "text-green-500" : "text-red-500"
            }`}
          >
            {formatCurrency(balance)}
          </p>
        </div>
      </div>

      <div className="card p-0">
        <h2 className="border-b p-4 text-lg font-semibold" style={{ borderColor: "var(--border)" }}>
          Transaktionen
        </h2>
        {transactions.length === 0 ? (
          <p className="muted p-8 text-center text-sm">
            Keine Transaktionen in diesem Monat.
          </p>
        ) : (
          <ul>
            {transactions.map((t) => (
              <li
                key={t.id}
                className="flex items-center gap-3 border-b px-4 py-3 last:border-0"
                style={{ borderColor: "var(--border)" }}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: colorForCategory(t.category) }}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {t.category}
                    {t.isRecurring && (
                      <span className="muted ml-2 rounded bg-black/5 px-1.5 py-0.5 text-[10px] dark:bg-white/10">
                        wiederkehrend
                      </span>
                    )}
                  </p>
                  <p className="muted truncate text-xs">
                    {new Date(t.date).toLocaleDateString("de-DE")}
                    {t.note ? ` · ${t.note}` : ""}
                  </p>
                </div>
                <span
                  className={`text-sm font-semibold tabular-nums ${
                    t.type === "income" ? "text-green-500" : "text-red-500"
                  }`}
                >
                  {t.type === "income" ? "+" : "−"}
                  {formatCurrency(t.amount)}
                </span>
                <DeleteButton id={t.id} action={deleteTransaction} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
