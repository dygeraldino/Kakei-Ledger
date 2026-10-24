import type { SupportedCurrency } from "@/lib/domain/types";

export const DEFAULT_CURRENCY: SupportedCurrency = "COP";

const NO_DECIMALS_CURRENCIES = new Set<string>(["COP", "CLP", "JPY"]);

const formattersCache = new Map<string, Intl.NumberFormat>();
const compactFormattersCache = new Map<string, Intl.NumberFormat>();

function getFormatter(currency: string): Intl.NumberFormat {
  let formatter = formattersCache.get(currency);
  if (!formatter) {
    const isNoDecimals = NO_DECIMALS_CURRENCIES.has(currency);
    formatter = new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency,
      minimumFractionDigits: isNoDecimals ? 0 : 2,
      maximumFractionDigits: 2,
    });
    formattersCache.set(currency, formatter);
  }
  return formatter;
}

function getCompactFormatter(currency: string): Intl.NumberFormat {
  let formatter = compactFormattersCache.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    });
    compactFormattersCache.set(currency, formatter);
  }
  return formatter;
}

/**
 * Formats an amount with its currency symbol/code for the UI.
 * Financial arithmetic lives in Postgres (exact NUMERIC); this is display only.
 */
export function formatMoney(
  amount: number,
  currency: string = DEFAULT_CURRENCY,
): string {
  try {
    return getFormatter(currency).format(amount);
  } catch {
    return getFormatter(DEFAULT_CURRENCY).format(amount);
  }
}

/** Short form for chart axes: $1,2 M instead of $ 1.200.000. */
export function formatCompactMoney(
  amount: number,
  currency: string = DEFAULT_CURRENCY,
): string {
  try {
    return getCompactFormatter(currency).format(amount);
  } catch {
    return getCompactFormatter(DEFAULT_CURRENCY).format(amount);
  }
}

/** Formats an absolute amount with an explicit direction, if any. */
export function formatSignedMoney(
  amount: number,
  currency: string = DEFAULT_CURRENCY,
  direction: "income" | "expense" | "none" = "none",
): string {
  const prefix = direction === "income" ? "+" : direction === "expense" ? "−" : "";
  return `${prefix}${formatMoney(Math.abs(amount), currency)}`;
}

/**
 * Backwards-compatible COP helpers.
 */
export function formatCop(amount: number): string {
  return formatMoney(amount, DEFAULT_CURRENCY);
}

export function formatCompactCop(amount: number): string {
  return formatCompactMoney(amount, DEFAULT_CURRENCY);
}

export function formatSignedCop(
  amount: number,
  direction: "income" | "expense" | "none" = "none",
): string {
  return formatSignedMoney(amount, DEFAULT_CURRENCY, direction);
}
