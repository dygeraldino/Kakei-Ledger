/**
 * Pure currency rules for the UI. Totals are derived in Postgres
 * (`account_balances`, `monthly_summaries`, `get_period_analytics`), which never
 * add amounts of different currencies together. These helpers only decide which
 * currency a view shows and group already-computed numbers by currency.
 */

import {
  supportedCurrencies,
  type AccountBalance,
  type SupportedCurrency,
} from "@/lib/domain/types";

export function isSupportedCurrency(
  value: unknown,
): value is SupportedCurrency {
  return (
    typeof value === "string" &&
    (supportedCurrencies as readonly string[]).includes(value)
  );
}

/** Currencies with at least one active account, in the canonical order. */
export function currenciesInUse(
  accounts: AccountBalance[],
): SupportedCurrency[] {
  const present = new Set(
    accounts
      .filter((account) => account.archivedAt === null)
      .map((account) => account.currency),
  );

  return supportedCurrencies.filter((currency) => present.has(currency));
}

/**
 * The currency a view opens on. An explicit and valid request wins; otherwise
 * COP when the user keeps a COP account, then the first currency they hold.
 * A currency the user does not hold is never invented.
 */
export function resolveCurrency(
  requested: string | null | undefined,
  accounts: AccountBalance[],
): SupportedCurrency {
  if (isSupportedCurrency(requested)) {
    return requested;
  }

  const held = currenciesInUse(accounts);
  if (held.includes("COP")) {
    return "COP";
  }

  return held[0] ?? "COP";
}

/** Rounds to cents so repeated float additions do not leak into the label. */
export function roundAmount(value: number): number {
  return Math.round(value * 100) / 100;
}

export type CurrencyGroup = {
  currency: SupportedCurrency;
  total: number;
  accounts: AccountBalance[];
};

/**
 * One group per currency holding at least one account. The totals are separate
 * on purpose: nothing here ever sums COP and USD into a single number.
 */
export function balancesByCurrency(
  accounts: AccountBalance[],
  { includeArchived = false }: { includeArchived?: boolean } = {},
): CurrencyGroup[] {
  const visible = includeArchived
    ? accounts
    : accounts.filter((account) => account.archivedAt === null);

  return supportedCurrencies
    .map((currency) => {
      const group = visible.filter(
        (account) => account.currency === currency,
      );

      return {
        currency,
        total: roundAmount(
          group.reduce((sum, account) => sum + account.balance, 0),
        ),
        accounts: group,
      };
    })
    .filter((group) => group.accounts.length > 0);
}

export type CurrencyNet = {
  currency: SupportedCurrency;
  total: number;
};

/**
 * Nets signed movement amounts keeping one total per currency, so a day that
 * mixes currencies shows one line per currency instead of a meaningless sum.
 */
export function netByCurrency(
  movements: Array<{
    currency: SupportedCurrency;
    signedAmount: number;
  }>,
): CurrencyNet[] {
  const totals = new Map<SupportedCurrency, number>();

  for (const movement of movements) {
    totals.set(
      movement.currency,
      roundAmount((totals.get(movement.currency) ?? 0) + movement.signedAmount),
    );
  }

  return supportedCurrencies
    .filter((currency) => totals.has(currency))
    .map((currency) => ({ currency, total: totals.get(currency) ?? 0 }));
}
