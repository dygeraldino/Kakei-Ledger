export const DEFAULT_CURRENCY = "COP" as const;

const copFormatter = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: DEFAULT_CURRENCY,
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/**
 * Formats an amount expressed in COP units for the UI.
 * Financial arithmetic lives in Postgres (exact NUMERIC); this is display only.
 */
export function formatCop(amount: number): string {
  return copFormatter.format(amount);
}
