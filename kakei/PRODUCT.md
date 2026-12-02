# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A person managing their household finances in Colombia who keeps their money in cash, bank accounts, and digital wallets. They open Kakei often to record a day's expense or income and, less often, to check how much they have and where the month's money went. The interface is in Spanish, and Colombian pesos (COP) is the default currency.

## Product Purpose

Kakei is a personal ledger: it records income, expenses, donations, and transfers between the user's own accounts, and shows balances derived from history. It exists so a person can confidently answer "how much do I have" and "where did it go" without maintaining spreadsheets. Success means recording a transaction takes seconds, and the balance shown is always the one produced by the transactions — never a stored value that can drift out of sync.

## Positioning

A small, exact ledger: balances are computed in Postgres from transactions, internal transfers are recorded once and don't change total net worth, and ownership of every row is enforced by RLS and composite foreign keys. There is no banking integration, budgeting, or lending in this version.

## Operating Context

- Next.js 16 web application (App Router), local Supabase during development, Docker for the app.
- Desktop and mobile browsers; the same account and the same data on both.
- Multi-currency: each account holds one currency (COP by default), and every total is shown per currency — amounts of different currencies are never summed.
- Categories are either income or expense; a transfer carries no category.
- Tags cut across categories and a movement can carry several. They apply to income, expense, and donation, never to transfers.
- Work happens in short sessions: add a transaction, look at the summary, leave.

## Capabilities and Constraints

- Email and password authentication via Supabase Auth. There is no profiles table; `auth.uid()` identifies the owner.
- Accounts have a name, type, currency, and optional notes.
- Income or expense categories, with a unique name per user (case-insensitive). Categories can be renamed; removing one archives it, so history keeps its name, and creating the same name restores the same category.
- Transaction types: income, expense, donation, and transfer. Amounts are always positive, `NUMERIC(16,2)`.
- Movements can be edited (type, amount, account, category, date, note, and tags) or deleted. Deleting reverses the movement's effect on every affected balance; a movement that names a closed account can be annotated but not rebalanced or deleted.
- Transfer: a single row with distinct source and destination accounts, no category. A transfer stays within one currency; an exchange moves money between accounts of different currencies.
- Accounts close only when their derived balance is exactly zero. Closed accounts keep naming their history and disappear from new-entry forms.
- Tags: user-owned, unique by name, many-to-many with movements. Archived tags keep naming history and are restored by creating the same name.
- Balances computed in the `account_balances` view; never stored.
- Metrics (`/metricas`): period analytics with a comparable previous window, a zero-filled trend by day, week (Monday), or month, a category breakdown with drill-down to the underlying movements, and an account filter. Transfers are excluded; donations are shown apart from expenses and still reduce the net balance. Period windows and their comparison are resolved client-side in `src/lib/domain/periods.ts`; the aggregation itself is one Postgres RPC.
- No lending, no bank sync, no budgets in this version.
- Interface in Spanish; dates and currency follow Colombian conventions.

## Brand Commitments

- Name: Kakei (家計, "household economy" in Japanese).
- Calm, precise, direct voice; no gamification or investment language.

## Evidence on Hand

- There is no real user data, transaction data, or testimonials. The local database starts empty.
- Any demonstration figures used to review the design must be synthetic and must not be presented as real data.

## Product Principles

1. Accuracy first: money is stored as exact decimals and balances are derived from history.
2. Recording must be fast: each screen's primary action is in view and the form asks only for what's necessary.
3. A single source of truth: financial rules live in Postgres; the UI exposes them, it doesn't duplicate them.
4. No unused layers: no tables, columns, or abstractions until there is a real need.
5. Explicit ownership: every read and write is scoped to the authenticated user, even when the UI misbehaves.
