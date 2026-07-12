"use client";

import { useActionState, useEffect, useRef } from "react";
import { addAsset } from "@/app/actions/assets";
import type { ActionState } from "@/app/actions/transactions";

const initial: ActionState = { ok: false };

export function AssetForm() {
  const [state, formAction, isPending] = useActionState(addAsset, initial);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="card space-y-4">
      <h2 className="text-lg font-semibold">Asset hinzufügen</h2>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="label" htmlFor="symbol">
            Ticker
          </label>
          <input
            id="symbol"
            name="symbol"
            type="text"
            required
            placeholder="AAPL"
            className="field uppercase"
          />
        </div>
        <div>
          <label className="label" htmlFor="shares">
            Anzahl
          </label>
          <input
            id="shares"
            name="shares"
            type="number"
            step="any"
            min="0"
            required
            placeholder="10"
            className="field"
          />
        </div>
        <div>
          <label className="label" htmlFor="buyPrice">
            Kaufpreis (Orig.-Währung)
          </label>
          <input
            id="buyPrice"
            name="buyPrice"
            type="number"
            step="0.01"
            min="0"
            required
            placeholder="150,00"
            className="field"
          />
        </div>
      </div>

      {state.error && <p className="text-sm text-red-500">{state.error}</p>}

      <button type="submit" disabled={isPending} className="btn-primary">
        {isPending ? "Speichern…" : "Hinzufügen"}
      </button>
    </form>
  );
}
