# Kakei-Ledger

A personal ledger for household finances. Track income, expenses, donations, and transfers between your own accounts, and always see balances derived from actual history.

Built with Next.js 16 (App Router), Supabase (Postgres, Auth, RLS), Tailwind CSS, and TypeScript. Amounts are in COP and the UI is in Spanish.

## Features

- Email/password auth with Supabase Auth
- Accounts of type bank, cash, or wallet
- Income and expense categories, unique per user
- Transactions: income, expense, donation, and transfer
- Tags (etiquetas) orthogonal to categories, with usage counts
- Rename and archive instead of delete: history keeps every name, and accounts only close at an exact zero balance
- Balances computed in Postgres (`account_balances` view), never stored
- Monthly summary
- Per-user data isolation enforced by RLS

## Getting Started

Requirements: Node.js, Docker (for the local Supabase stack), and the Supabase CLI (included as a devDependency; use `npx supabase`).

```bash
cd kakei
npm install

# create .env.local from the example
cp .env.example .env.local

# start local Supabase and apply migrations (the seed is intentionally empty)
npx supabase start
npx supabase db reset

npm run dev
```

Open http://localhost:3000.

## Tests

Database behavior (RLS, financial rules, archive semantics) is covered by pgTAP tests in `kakei/supabase/tests/`:

```bash
cd kakei
npx supabase test db    # requires the local Supabase stack running
```

## Run with Docker

The app image expects a Supabase instance running on the host:

```bash
cd kakei
docker compose up app          # run the built image
docker compose build app       # rebuild
```

## Project Layout

```
kakei/
  src/app/          routes: /login plus protected app pages (/, /movimientos, /cuentas, /categorias)
  src/components/   UI and finance components
  src/lib/          domain logic, schemas, Supabase clients
  supabase/         migrations, tests, local config
  PRODUCT.md        product context and principles
```
