"use client";

import { useActionState, useEffect, useRef } from "react";
import { addTransaction, type ActionState } from "@/app/actions/transactions";
import { CATEGORIES } from "@/lib/constants";
import { toMonthKey } from "@/lib/format";

const initial: ActionState = { ok: false };

export function TransactionForm() {
  const [state, formAction, isPending] = useActionState(addTransaction, initial);
  const formRef = useRef<HTMLFormElement>(null);
  const today = `${toMonthKey(new Date())}-${String(new Date().getDate()).padStart(2, "0")}`;

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="card space-y-4">
      <h2 className="text-lg font-semibold">Neue Transaktion</h2>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="amount">
            Betrag (€)
          </label>
          <input
            id="amount"
            name="amount"
            type="number"
            step="0.01"
            min="0"
            required
            placeholder="0,00"
            className="field"
          />
        </div>
        <div>
          <label className="label" htmlFor="type">
            Typ
          </label>
          <select id="type" name="type" className="field" defaultValue="expense">
            <option value="expense">Ausgabe</option>
            <option value="income">Einnahme</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="category">
            Kategorie
          </label>
          <select id="category" name="category" className="field" defaultValue="Essen">
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="date">
            Datum
          </label>
          <input
            id="date"
            name="date"
            type="date"
            required
            defaultValue={today}
            className="field"
          />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="note">
          Notiz (optional)
        </label>
        <input id="note" name="note" type="text" placeholder="z.B. Wocheneinkauf" className="field" />
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input name="isRecurring" type="checkbox" className="h-4 w-4" />
        Wiederkehrend (z.B. Abo / Miete)
      </label>

      {state.error && <p className="text-sm text-red-500">{state.error}</p>}

      <button type="submit" disabled={isPending} className="btn-primary">
        {isPending ? "Speichern…" : "Hinzufügen"}
      </button>
    </form>
  );
}
