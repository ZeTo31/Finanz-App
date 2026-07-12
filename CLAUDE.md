# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

> **Next.js version note:** This project uses Next.js 16 with breaking changes vs. older versions. Consult `node_modules/next/dist/docs/` before writing Next.js code (see AGENTS.md above).

## Commands

```bash
npm run dev      # Start dev server (http://localhost:3000)
npm run build    # Production build
npm start        # Serve the production build
npm run lint     # ESLint (eslint-config-next: core-web-vitals + typescript)
```

Database (Prisma + SQLite, local file at `prisma/dev.db`, path from `DATABASE_URL` in `.env`):

```bash
npx prisma migrate dev --name <name>   # Create + apply a migration after editing schema.prisma
npx prisma generate                    # Regenerate the Prisma client
npx prisma studio                      # Inspect/edit the local DB in a browser
```

There is no test runner configured in this project.

## Architecture

Personal finance & portfolio app. Two feature areas — **Cashflow** (manual income/expense tracking) and **Portfolio** (stock positions with live-ish quotes) — plus a `/` dashboard. All data is local; single-user, single-currency (`EUR`), no auth.

**Data flow (App Router + Server Actions, no API routes):**
- Pages under `app/*/page.tsx` are async Server Components that read data directly via functions in `app/actions/*.ts`.
- Mutations are `"use server"` actions in `app/actions/` (`transactions.ts`, `assets.ts`). They validate input with **zod**, write via Prisma, then `revalidatePath()` the affected routes (each mutation revalidates its own page **and** `/`).
- Client Components (`app/components/`) handle forms and interactivity. Forms use React's `useActionState` against the shared `ActionState` (`{ ok, error? }`) type defined in `app/actions/transactions.ts`.
- `dynamic = "force-dynamic"` is set on pages that depend on live quotes (e.g. `app/portfolio/page.tsx`) so quote freshness isn't defeated by static caching.

**Prisma models** (`prisma/schema.prisma`): `Transaction` (amount is always positive; sign derives from `type` = `"income"`/`"expense"`), `Asset` (portfolio position), `PriceCache` (one cached EOD quote per ticker). Import the client only via the singleton in `lib/prisma.ts` — never `new PrismaClient()` (avoids exhausting connections under dev HMR).

**Quotes (`lib/quotes.ts`, `"server-only"`):** wraps `yahoo-finance2` v4 (instantiated as a class). `getQuote` enforces a **once-per-ticker-per-day** API budget via the `PriceCache` table, falling back to a stale cached value (`stale: true`) on API failure or invalid ticker. Quotes are returned in the ticker's **original currency**. `getPortfolioHistory` reconstructs the value curve from historical closes using **current** holdings (past buys/sells are intentionally ignored) and converts each close to EUR with the **current** daily FX rate (no historical FX). yahoo-finance2's types are heavily overloaded, so responses are cast to the narrow fields actually used.

**Currency conversion (`lib/fx.ts`, `"server-only"`):** EUR is the fixed base currency; all portfolio totals, cost, gain and charts are computed in EUR. Exchange rates come from the ECB daily reference rates (`eurofxref-daily.xml`) — free, no API key — cached **once per day** in the `FxRate` table (one fetch refreshes all currencies; rows store *foreign per 1 EUR*). On fetch failure it falls back to the last stored rates (`stale: true`); if nothing is cached, only EUR converts. `convertToEur` handles the GBp/GBX (pence) special case. Each `Asset` stores its `currency` (captured from the live quote at creation); `buyPrice` is entered/stored in that original currency. **Historical note:** pre-existing assets keep `currency = "EUR"` (rate 1.0) so their figures are unchanged — only assets added after this feature use real FX conversion. The portfolio table shows original currency, original price and the applied FX rate alongside the EUR values.

> **Prisma gotcha:** after a schema change + `prisma generate`, a long-running `next dev` server keeps the *old* generated client in memory (you'll see `Cannot read properties of undefined (reading '<model>')`). Restart the dev server to pick up the regenerated client.

**Conventions:**
- Path alias `@/*` maps to the repo root (see `tsconfig.json`), e.g. `@/lib/prisma`, `@/app/actions/...`.
- Categories, transaction types, and their chart colors are centralized in `lib/constants.ts`; `colorForCategory()` gives deterministic fallback colors. Formatting helpers (currency, percent, `monthRange`) live in `lib/format.ts`.
- Code comments and UI copy are in German.
- Styling is Tailwind CSS v4 (config-less, via `@tailwindcss/postcss`); shared classes like `card` / `muted` and theme CSS variables (e.g. `--border`) are defined in `app/globals.css`. Charts use **recharts**.
