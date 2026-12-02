# Kakei (家計)

**A personal household ledger.** Record income, expenses, donations, and transfers between your own accounts, and always see balances derived from the actual history — never a stored number that can drift out of sync.

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js%2016-000000?logo=next.js&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white">
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind%20CSS%20v4-06B6D4?logo=tailwindcss&logoColor=white">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white">
</p>

> 🇨🇴 The UI is in Spanish and COP is the default currency. This is a real product built for a real user, not a generic starter.

**[Live demo](https://kakei-ledger.vercel.app/)** — sign in with `demo@kakei.app` / `demo-kakei-2026` (shared demo account; data may be reset).

## What it does

Kakei is a small, exact ledger for household finances: accounts (bank, cash, wallet), income/expense categories, tags, and movements — income, expense, donation, transfer, and cross-currency exchange. Balances and monthly totals are computed in Postgres and derived from the movement history, so the number you see is always the one the transactions produce.

## Why this project is interesting

- **Financial integrity lives in the database, not the client.** Balances come from a Postgres view (`account_balances`), monthly totals from `monthly_summaries`, and analytics from one RPC. The browser never sums the ledger, and balances are never stored.
- **Multi-currency done carefully.** Each account holds one currency (COP, USD, EUR, MXN, BRL, GBP, JPY, CLP, PEN, ARS, CAD). Totals are always grouped per currency and never summed across currencies; a transfer stays within one currency, an exchange moves money between them.
- **Security by construction.** Every table has Row-Level Security scoped to the authenticated user, and cross-user references are blocked by composite `(id, owner_id)` foreign keys — not by client-side filtering.
- **Archive, don't delete.** Renaming or removing an account, category, or tag archives it, so history keeps every name; an account only closes at an exactly-zero balance.
- **Tested at both layers.** 219 pgTAP tests cover the database (RLS, financial rules, archive semantics, multi-currency) and 127 Vitest tests cover the pure domain logic.

## Features

- Email/password authentication via Supabase Auth
- Accounts of type bank, cash, or wallet, each with a single currency
- Income and expense categories, unique per user
- Tags orthogonal to categories, with usage counts
- Movements: income, expense, donation, transfer, and exchange
- Balances and monthly summaries derived in Postgres, never stored
- Metrics (`/metricas`): period analytics with a comparable previous window, a zero-filled trend (day/week/month), category breakdown with drill-down, and an account filter
- Rename and archive instead of delete; close accounts at exactly zero balance

## Tech stack

- **Next.js 16** (App Router, Turbopack) · React 19 · **TypeScript**
- **Tailwind CSS v4** (CSS-first), semantic tokens
- **Supabase** — Postgres, Auth, and Row-Level Security
- **Base UI** (`@base-ui/react`) + shadcn components · **Recharts**
- **Zod** for input validation
- **pgTAP** (database) and **Vitest** (unit) test suites
- **Docker** — multi-stage image, `output: "standalone"`

## Getting started

Requirements: Node.js and Docker (for the local Supabase stack). The Supabase CLI is a devDependency, so use `npx supabase` — no global install needed.

```bash
cd kakei
npm install

# create .env.local from the example
cp .env.example .env.local

# start the local Supabase stack and apply migrations
npx supabase start
npx supabase db reset

npm run dev
```

Open http://localhost:3000. The local seed is intentionally empty; sign up with any email and password.

## Tests

```bash
cd kakei
npm test                 # Vitest — pure domain modules
npx supabase test db     # pgTAP — RLS, financial rules, archive semantics
```

## Run with Docker

The app image expects a Supabase instance on the host:

```bash
cd kakei
docker compose up app
```

## Deploy to Vercel

No code changes required — only dashboard configuration: Root Directory = `kakei`, and environment variables `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` pointing at the hosted Supabase project (with the Vercel origin added to Supabase's allowed redirect URLs).

## Project structure

```
kakei/
  src/app/           routes — /login plus the protected app (/, /movimientos, /cuentas, /categorias, /metricas)
  src/components/    UI and finance components (forms, cards, metrics, charts)
  src/modules/       per-entity data.ts (Supabase reads/writes) and actions.ts (server actions)
  src/lib/           pure domain helpers (money, dates, currency, periods), Zod schemas, Supabase clients
  supabase/          migrations, pgTAP tests, local config
  PRODUCT.md         product context and principles
  DESIGN.md          design system and visual language
```
