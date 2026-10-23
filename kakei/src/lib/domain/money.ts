export const DEFAULT_CURRENCY = "COP" as const;

const copFormatter = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: DEFAULT_CURRENCY,
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const compactCopFormatter = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: DEFAULT_CURRENCY,
  notation: "compact",
  maximumFractionDigits: 1,
});

/**
 * Formats an amount expressed in COP units for the UI.
 * Financial arithmetic lives in Postgres (exact NUMERIC); this is display only.
 */
export function formatCop(amount: number): string {
  return copFormatter.format(amount);
}

/** Short form for chart axes: $1,2 M instead of $ 1.200.000. */
export function formatCompactCop(amount: number): string {
  return compactCopFormatter.format(amount);
}

/** Formats an absolute amount with an explicit direction, if any. */
export function formatSignedCop(
  amount: number,
  direction: "income" | "expense" | "none" = "none",
): string {
  const prefix = direction === "income" ? "+" : direction === "expense" ? "−" : "";
  return `${prefix}${copFormatter.format(Math.abs(amount))}`;
}
