"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { monthRange } from "@/lib/format";

const transactionSchema = z.object({
  amount: z.coerce.number().positive("Betrag muss größer als 0 sein"),
  type: z.enum(["income", "expense"]),
  category: z.string().min(1, "Kategorie ist erforderlich"),
  date: z.coerce.date(),
  isRecurring: z.boolean(),
  note: z.string().max(280).optional().nullable(),
});

export type ActionState = { ok: boolean; error?: string };

export async function addTransaction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = transactionSchema.safeParse({
    amount: formData.get("amount"),
    type: formData.get("type"),
    category: formData.get("category"),
    date: formData.get("date"),
    isRecurring: formData.get("isRecurring") === "on",
    note: (formData.get("note") as string) || null,
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Ungültige Eingabe" };
  }

  await prisma.transaction.create({ data: parsed.data });
  revalidatePath("/cashflow");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteTransaction(id: string): Promise<void> {
  await prisma.transaction.delete({ where: { id } });
  revalidatePath("/cashflow");
  revalidatePath("/");
}

export async function getTransactions(month?: string) {
  if (month) {
    const { start, end } = monthRange(month);
    return prisma.transaction.findMany({
      where: { date: { gte: start, lt: end } },
      orderBy: { date: "desc" },
    });
  }
  return prisma.transaction.findMany({ orderBy: { date: "desc" } });
}
