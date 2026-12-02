# AGENTS.md

Kakei is a personal household ledger: Next.js 16 App Router + Supabase (Postgres, Auth, RLS), TypeScript, and Tailwind v4. The UI is Spanish; COP is the default currency. The app lives in `kakei/`; the repo root has no `package.json`. Run app commands from `kakei/`.

Out of scope per `kakei/PRODUCT.md`: lending, bank sync, and budgets. Don't add them without an explicit request.

## Commands

The Supabase CLI is a devDependency; use `npx supabase` (no global install needed).

- `npm install`
- `cp .env.example .env.local` — required; the app reads `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- `npx supabase start` — local stack (Docker required).
- `npx supabase db reset` — recreate the local DB from `supabase/migrations/` + `supabase/seed.sql`; destructive.
- `npm run dev` — http://localhost:3000.
- `npm run lint` — ESLint 9.
- `npx tsc --noEmit` — typecheck; there is no `typecheck` script.
- `npx supabase test db` — pgTAP tests in `kakei/supabase/tests/*.test.sql`; the local stack must be running.
- `npm test` — vitest over the pure domain modules in `kakei/src/**/*.test.ts` (config: `vitest.config.mts`); no DOM, no database. There is no e2e suite.
- `npm run db:types` — regenerate `src/lib/supabase/database.types.ts` from the local DB; run after schema changes and never hand-edit it.
- `npm run build` — production build.

Verify in this order: `npm run lint` -> `npx tsc --noEmit` -> `npm test` -> `npx supabase test db` (when SQL changed) -> `npm run build`.

Schema change flow: add a timestamped migration, run `npx supabase db reset`, run `npm run db:types`, then extend the pgTAP tests. Each test file declares `select plan(N)`; update `N` when adding assertions.

For the container: `docker compose up app` expects Supabase on the host. `NEXT_PUBLIC_*` values are inlined at build time and also read at runtime; pass them as build args and compose env. `next.config.ts` sets `output: "standalone"` for the image; don't remove it.

## Structure

- `kakei/src/app/(app)/` — authenticated routes (`/`, `/movimientos`, `/metricas`, `/cuentas`, `/categorias`); its layout calls `requireUser()`. `kakei/src/app/login/` is public. The dashboard is `kakei/src/app/(app)/page.tsx`, not `src/app/page.tsx`.
- `kakei/src/proxy.ts` — Next.js 16 replacement for `middleware.ts`; only refreshes Supabase cookies. Authorization is `requireUser()` in pages/actions plus RLS; never rely on the proxy alone.
- `kakei/src/modules/<entity>/data.ts` — Supabase reads/writes. `actions.ts` — `"use server"` actions that call `requireUser()`, validate with Zod, return `FormActionState`, and revalidate affected paths.
- `kakei/src/lib/schemas/` — Zod inputs; `kakei/src/lib/domain/` — money/date/label/type helpers; `kakei/src/lib/supabase/` — request-scoped clients and generated types. DB columns are snake_case; domain types are camelCase; map them in `data.ts`.

Use `getClaims()` (as in `kakei/src/lib/auth.ts`) to verify identity; don't use `getSession()` as authorization.

## Database rules

- Financial rules live in Postgres, not TypeScript. Balances come from `account_balances`; monthly totals from `monthly_summaries`; usage counts from `category_usage` and `tag_usage`; period analytics for `/metricas` from the `get_period_analytics` RPC. Balances are never stored, and the browser never sums the ledger itself.
- `get_period_analytics(p_from, p_to, p_prev_from, p_prev_to, p_bucket, p_account_id, p_category_id, p_uncategorized)` returns every aggregate for one period plus a comparable window. Transfers are excluded everywhere; donations are their own column instead of being folded into expenses. `bucket` is `day`/`week`/`month`, weeks start on Monday, and the returned series is zero-filled. `/metricas` decides the window and the bucket in TypeScript (`src/lib/domain/periods.ts`), the RPC only aggregates the range it is given.
- Create transactions through the `create_transaction_with_tags` RPC so the movement and its tag links commit atomically. Don't insert `transactions` and `transaction_tags` separately.
- Amounts are positive `NUMERIC(16,2)`; each account holds one currency and totals are never summed across currencies. The app passes validated decimal strings to Postgres; never round-trip an amount through a float before writing. `Number(...)` is for display/aggregation only.
- In the UI, "delete" means archive (`archived_at`) for accounts, categories, and tags: history keeps its names and archived rows can't be used in new movements. Closing an account requires exactly zero balance (`archive_account`).
- Every public table has RLS scoped to `(select auth.uid()) = owner_id`; cross-user references are blocked by composite `(id, owner_id)` foreign keys. New tables need RLS enabled, policies, grants to `authenticated`, and `revoke ... from anon`. Views use `security_invoker = true`.
- Actions map Postgres errors to Spanish messages: `KA001`–`KA007`, `P0002`, plus `23503`, `23505`, `23514`. Handle new codes where they can be raised.
- Row locks inside validators use `SELECT ... FOR UPDATE` over a plain table scan sorted by id: Postgres rejects the clause with `DISTINCT` or set-returning functions (`unnest`) in the target list (0A000), even in a subquery. Don't "simplify" those queries back.
- Keep `supabase/seed.sql` empty: local data starts with no accounts or categories.

## Conventions and gotchas

- UI copy is Spanish; use `kakei/src/lib/domain/labels.ts` for labels and `formatCop` for money. Dates use the `America/Bogota` helpers in `kakei/src/lib/domain/dates.ts`; date-only values are parsed at noon UTC. Don't use server-local time.
- Amount inputs accept a comma decimal separator; `normalizeAmount` converts it. Zod allows up to 12 integer digits and 2 decimals.
- shadcn is configured for Base UI (`@base-ui/react`), not Radix: use `render={<Link ... />}` (and `nativeButton={false}` where needed), not `asChild`. `cn` comes from the `cn` package; `@/lib/utils` re-exports it.
- Tailwind v4 is CSS-first in `kakei/src/app/globals.css` (no `tailwind.config.*`). Use the semantic tokens defined there (`bg-sidebar`, `text-muted-foreground`, `text-income`, etc.). The app is light-only: there is no `.dark` block and no dark theme. `next.config.ts` wires the `@tailwindcss/turbopack` loader for `*.css`; keep that rule.
- Forms use `useActionState` + `IDLE_FORM_STATE` and the `FormActionState` shape; follow that pattern for new mutations.
- `kakei/src/lib/domain/periods.ts` and `metrics.ts` are pure: no clock, no database, no React. They hold the period presets, bucket rule, deltas and formatters, and they are covered by vitest. Pass `today` in from `todayInBogota()`.
- Charts use Recharts (client components). `src/components/metrics/category-bars.tsx` is a CSS list instead of a chart on purpose: each row needs a name, amount, share, delta and a link.
- `/metricas` keeps every piece of state in the URL (`p`, `desde`/`hasta` for a custom range, `cta`, `tipo`, `cat`, `page`). Build links with `metricsHref` (`src/lib/metrics-url.ts`) so a custom range survives period, type, drill and pagination links.
- `kakei/README.md` is stale create-next-app boilerplate; use the root `README.md` and `kakei/PRODUCT.md`.
- This is Next.js 16, not the version in training data. Read `kakei/node_modules/next/dist/docs/` before changing framework code; `params`/`searchParams` are Promises. `kakei/AGENTS.md` contains a block managed by `next dev` — keep it intact and commit it.
- On Windows, PowerShell blocks `npm.ps1`/`npx.ps1` (execution policy): run npm/npx through `cmd /c "..."` or cmd itself.
