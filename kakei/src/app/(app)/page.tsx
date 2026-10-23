import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";

import { AccountLine } from "@/components/finance/account-card";
import { MonthlySummaryStrip } from "@/components/finance/monthly-summary";
import { TransactionActionsProvider } from "@/components/finance/transaction-actions";
import { TransactionList } from "@/components/finance/transaction-list";
import { MonthStamp } from "@/components/month-stamp";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import {
  currentMonthStart,
  formatMonthYear,
  getBogotaHour,
  greetingForHour,
} from "@/lib/domain/dates";
import { formatCop } from "@/lib/domain/money";
import { describeTransactions } from "@/lib/domain/transactions";
import { listAccounts } from "@/modules/accounts/data";
import { listCategories } from "@/modules/categories/data";
import { listTags } from "@/modules/tags/data";
import {
  getMonthlySummary,
  listRecentTransactions,
} from "@/modules/transactions/data";

export const metadata: Metadata = {
  title: "Resumen",
};

export default async function DashboardPage() {
  const { supabase } = await requireUser();
  const now = new Date();
  const monthStart = currentMonthStart(now);

  const [allAccounts, allCategories, tags, summary, recentTransactions] =
    await Promise.all([
      listAccounts(supabase, { includeArchived: true }),
      listCategories(supabase, { includeArchived: true }),
      listTags(supabase),
      getMonthlySummary(supabase, monthStart),
      listRecentTransactions(supabase, { limit: 8 }),
    ]);

  const accounts = allAccounts.filter((account) => !account.archivedAt);
  const totalBalance = accounts.reduce(
    (total, account) => total + account.balance,
    0,
  );
  const recent = describeTransactions(
    recentTransactions,
    allAccounts,
    allCategories,
  );
  const greeting = greetingForHour(getBogotaHour(now));
  const hasAccounts = accounts.length > 0;

  return (
    <div className="space-y-9">
      <header className="flex items-start justify-between gap-5">
        <div className="min-w-0">
          <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">
            {formatMonthYear(now)}
          </p>
          <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-foreground sm:text-3xl">
            {greeting}.
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-6 text-muted-foreground">
            {hasAccounts
              ? "Este es el estado de tu libro hoy."
              : "Abre tu primera cuenta para empezar a llevar el libro."}
          </p>
        </div>
        <MonthStamp date={now} />
      </header>

      <section className="relative overflow-hidden rounded-xl bg-sidebar px-6 py-6 text-sidebar-foreground sm:py-7">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-6 -bottom-16 select-none text-[11rem] leading-none font-semibold text-paper/[0.045]"
        >
          家計
        </span>

        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-xs tracking-[0.16em] text-sidebar-foreground/55 uppercase">
              Saldo total
            </p>
            <p className="mt-2 font-mono text-[2rem] leading-none tabular-nums tracking-[-0.02em] sm:text-[2.5rem]">
              {formatCop(totalBalance)}
            </p>
            <p className="mt-3 text-xs text-sidebar-foreground/55">
              {hasAccounts
                ? `${accounts.length === 1 ? "1 cuenta" : `${accounts.length} cuentas`} · ${formatMonthYear(now)}`
                : "Sin cuentas todavía"}
            </p>
          </div>

          <Button
            render={
              <Link href={hasAccounts ? "/movimientos" : "/cuentas"} />
            }
            nativeButton={false}
            className="bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/85"
          >
            {hasAccounts ? (
              <ArrowRight aria-hidden="true" />
            ) : (
              <Plus aria-hidden="true" />
            )}
            {hasAccounts ? "Registrar movimiento" : "Crear una cuenta"}
          </Button>
        </div>
      </section>

      <MonthlySummaryStrip
        summary={summary}
        action={
          <Link
            href="/metricas"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Ver métricas
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        }
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <section>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-base font-medium text-foreground">
              Últimos movimientos
            </h2>
            <Link
              href="/movimientos"
              className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Ver todos
            </Link>
          </div>

          <div className="mt-3 rounded-xl border border-border bg-card px-5">
            {recent.length > 0 ? (
              <TransactionActionsProvider
                options={{
                  accounts: allAccounts,
                  categories: allCategories,
                  tags,
                }}
              >
                <TransactionList
                  transactions={recent}
                  showDate
                  showActions
                />
              </TransactionActionsProvider>
            ) : (
              <div className="py-8">
                <p className="text-sm font-medium text-foreground">
                  {hasAccounts
                    ? "Tu libro está en blanco"
                    : "Aún no hay nada que mostrar"}
                </p>
                <p className="mt-1.5 max-w-sm text-sm leading-6 text-muted-foreground">
                  {hasAccounts
                    ? "Registra el primer gasto o ingreso y aparecerá aquí, con su fecha y su cuenta."
                    : "Cuando tengas una cuenta y registres un movimiento, el libro empezará a escribirse aquí."}
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-xl bg-sidebar p-5 text-sidebar-foreground">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-sm font-medium">Tus cuentas</h2>
            <Link
              href="/cuentas"
              className="text-[11px] text-sidebar-foreground/55 underline-offset-4 hover:text-sidebar-foreground hover:underline"
            >
              Gestionar
            </Link>
          </div>

          {hasAccounts ? (
            <ul className="mt-2">
              {accounts.slice(0, 5).map((account) => (
                <AccountLine key={account.id} account={account} />
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm leading-6 text-sidebar-foreground/60">
              Cuando crees una cuenta, su saldo aparecerá aquí.
            </p>
          )}

          <p className="mt-4 border-t border-sidebar-border pt-3 text-[11px] leading-5 text-sidebar-foreground/45">
            Los saldos derivan de tus movimientos, nunca se guardan como un
            número aparte.
          </p>
        </section>
      </div>
    </div>
  );
}
