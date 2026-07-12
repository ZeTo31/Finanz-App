"use client";

import { useRouter } from "next/navigation";

export function MonthFilter({ value }: { value: string }) {
  const router = useRouter();

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="month" className="muted text-sm">
        Monat
      </label>
      <input
        id="month"
        type="month"
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          router.push(v ? `/cashflow?month=${v}` : "/cashflow");
        }}
        className="field w-auto"
      />
    </div>
  );
}
