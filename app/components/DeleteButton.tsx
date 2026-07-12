"use client";

import { useTransition } from "react";

export function DeleteButton({
  id,
  action,
}: {
  id: string;
  action: (id: string) => Promise<void>;
}) {
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      aria-label="Löschen"
      disabled={isPending}
      onClick={() => startTransition(() => action(id))}
      className="rounded px-2 py-1 text-sm text-red-500 transition hover:bg-red-500/10 disabled:opacity-50"
    >
      {isPending ? "…" : "✕"}
    </button>
  );
}
