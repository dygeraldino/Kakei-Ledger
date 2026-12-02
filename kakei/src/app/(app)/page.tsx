import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";

import { CurrencyTabs } from "@/components/currency-tabs";
import { AccountLine } from "@/components/finance/account-card";
import { CurrencyNote } from "@/components/finance/currency-note";
import { MonthlySummaryStrip } from "@/components/finance/monthly-summary";
import { TransactionActionsProvider } from "@/components/finance/transaction-actions";
import { TransactionList } from "@/components/finance/transaction-list";
import { MonthStamp } from "@/components/month-stamp";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import {
  currenciesInUse,
  resolveCurrency,
  roundAmount,
} from "@/lib/domain/currency";
import {
  currentMonthStart,
  formatMonthYear,
  getBogotaHour,
  greetingForHour,
} from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { describeTransactions } from "@/lib/domain/transactions";
import { supportedCurrencies } from "@/lib/domain/types";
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

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const { supabase } = await requireUser();
  const now = new Date();
  const monthStart = currentMonthStart(now);

  const [allAccounts, allCategories, tags, recentTransactions] =
    await Promise.all([
      listAccounts(supabase, { includeArchived: true }),
      listCategories(supabase, { includeArchived: true }),
      listTags(supabase),
      listRecentTransactions(supabase, { limit: 8 }),
    ]);

  // The dashboard shows one currency at a time. Balances of different
  // currencies are never added together, and the month summary is requested
  // for exactly this currency.
  const currency = resolveCurrency(
    typeof params.moneda === "string" ? params.moneda : null,
    allAccounts,
  );
  const summary = await getMonthlySummary(supabase, monthStart, currency);

  const activeAccounts = allAccounts.filter((account) => !account.archivedAt);
  const selectedAccounts = activeAccounts.filter(
    (account) => account.currency === currency,
  );
  const totalBalance = roundAmount(
    selectedAccounts.reduce((total, account) => total + account.balance, 0),
  );
  const heldCurrencies = currenciesInUse(allAccounts);
  const tabCurrencies = supportedCurrencies.filter(
    (option) => heldCurrencies.includes(option) || option === currency,
  );
  const otherCurrencies = heldCurrencies.filter(
    (option) => option !== currency,
  );
  const hasAnyAccount = activeAccounts.length > 0;
  const hasCurrencyAccounts = selectedAccounts.length > 0;

  const recent = describeTransactions(
    recentTransactions,
    allAccounts,
    allCategories,
  );
  const greeting = greetingForHour(getBogotaHour(now));

  return (
    <div className="space-y-10">
      <header className="flex items-start justify-between gap-5">
        <div className="min-w-0">
          <h1 className="text-[30px] leading-[1.05] font-semibold tracking-[-0.04em] text-brand sm:text-[38px]">
            {greeting}.
          </h1>
          <p className="mt-3 max-w-[54ch] text-[15px] leading-6 text-muted-foreground">
            {hasAnyAccount
              ? "Este es el estado de tu libro hoy."
              : "Abre tu primera cuenta para empezar a llevar el libro."}
          </p>
        </div>
        <MonthStamp date={now} />
      </header>

      <section className="relative overflow-hidden rounded-xl bg-sidebar px-6 py-7 text-sidebar-foreground sm:px-8 sm:py-9">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -bottom-20 select-none text-[12rem] leading-none font-semibold text-paper/[0.05] sm:text-[15rem]"
        >
          家計
        </span>

        <div className="relative flex flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-medium tracking-[0.18em] text-sidebar-foreground/80 uppercase">
              Saldo total · {currency}
            </p>
            <p className="mt-3 font-mono text-[2.35rem] leading-none tracking-[-0.035em] tabular-nums text-sidebar-primary sm:text-[3.1rem]">
              {formatMoney(totalBalance, currency)}
            </p>
            <p className="mt-3.5 text-xs text-sidebar-foreground/85">
              {hasCurrencyAccounts
                ? `${selectedAccounts.length === 1 ? "1 cuenta" : `${selectedAccounts.length} cuentas`} · ${formatMonthYear(now)}`
                : hasAnyAccount
                  ? `Sin cuentas en ${currency}`
                  : "Sin cuentas todavía"}
            </p>

            <div className="mt-4">
              <CurrencyTabs
                currencies={tabCurrencies}
                selected={currency}
                hrefFor={(option) => `/?moneda=${option}`}
                label="Moneda del resumen"
                tone="onDark"
              />
            </div>
          </div>

          <Button
            render={<Link href={hasAnyAccount ? "/movimientos" : "/cuentas"} />}
            nativeButton={false}
            className="self-start bg-sidebar-primary font-semibold text-primary hover:bg-sidebar-primary/90 sm:self-auto"
          >
            {hasAnyAccount ? (
              <ArrowRight aria-hidden="true" />
            ) : (
              <Plus aria-hidden="true" />
            )}
            {hasAnyAccount ? "Registrar movimiento" : "Crear una cuenta"}
          </Button>
        </div>
      </section>

      <MonthlySummaryStrip
        summary={summary}
        currency={currency}
        action={
          <Link
            href={`/metricas?moneda=${currency}`}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Ver métricas
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <section>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-[15px] font-semibold text-foreground">
              Últimos movimientos
            </h2>
            <Link
              href="/movimientos"
              className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground transition-colors hover:text-foreground"
            >
              Ver todos
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-3 overflow-hidden rounded-lg border border-border bg-card px-5 shadow-kcard">
            {recent.length > 0 ? (
              <TransactionActionsProvider
                options={{
                  accounts: allAccounts,
                  categories: allCategories,
                  tags,
                }}
              >
                <TransactionList transactions={recent} showDate showActions />
              </TransactionActionsProvider>
            ) : (
              <div className="py-8">
                <p className="text-[13.5px] font-medium text-foreground">
                  {hasAnyAccount
                    ? "Tu libro está en blanco"
                    : "Aún no hay nada que mostrar"}
                </p>
                <p className="mt-1.5 max-w-sm text-[13px] leading-6 text-muted-foreground">
                  {hasAnyAccount
                    ? "Registra el primer gasto o ingreso y aparecerá aquí, con su fecha y su cuenta."
                    : "Cuando tengas una cuenta y registres un movimiento, el libro empezará a escribirse aquí."}
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="min-w-0">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-[15px] font-semibold text-foreground">
              Tus cuentas
              <span className="ml-1 font-normal text-muted-foreground">
                · {currency}
              </span>
            </h2>
            <div className="flex items-center gap-3">
              {otherCurrencies.length > 0 && (
                <CurrencyNote
                  variant="onLight"
                  label="Por qué una moneda a la vez"
                >
                  El resumen muestra una moneda a la vez; los saldos de monedas
                  distintas nunca se suman.
                </CurrencyNote>
              )}
              <Link
                href="/cuentas"
                className="text-[11.5px] text-muted-foreground transition-colors hover:text-foreground"
              >
                Gestionar
              </Link>
            </div>
          </div>

          <div className="mt-3 rounded-lg border border-border bg-card p-5 shadow-kcard">
            {hasCurrencyAccounts ? (
              <ul className="-mt-1">
                {selectedAccounts.slice(0, 5).map((account) => (
                  <AccountLine key={account.id} account={account} />
                ))}
              </ul>
            ) : (
              <p className="text-[13px] leading-6 text-muted-foreground">
                {hasAnyAccount
                  ? `Todavía no tienes cuentas en ${currency}.`
                  : "Cuando crees una cuenta, su saldo aparecerá aquí."}
              </p>
            )}

            {otherCurrencies.length > 0 && (
              <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
                También tienes cuentas en{" "}
                {otherCurrencies.map((option, index) => (
                  <span key={option}>
                    <Link
                      href={`/?moneda=${option}`}
                      className="underline underline-offset-2 hover:text-foreground"
                    >
                      {option}
                    </Link>
                    {index < otherCurrencies.length - 1 ? " · " : ""}
                  </span>
                ))}
                .
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
