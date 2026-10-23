/**
 * Presentation rules for /metricas. This module is pure: it never reads the
 * database and never depends on the server clock. Postgres owns the financial
 * arithmetic; these helpers turn exact aggregates into labels, deltas and
 * ordering.
 */

export type AnalyticsTotals = {
  income: number;
  expense: number;
  donation: number;
  movements: number;
};

export type AnalyticsSeriesPoint = AnalyticsTotals & {
  start: string;
};

export type AnalyticsCategory = {
  id: string | null;
  name: string;
  income: number;
  expense: number;
  donation: number;
  movements: number;
  previous: AnalyticsTotals;
};

export type PeriodAnalytics = {
  current: AnalyticsTotals;
  previous: AnalyticsTotals;
  series: AnalyticsSeriesPoint[];
  categories: AnalyticsCategory[];
  categorySeries: AnalyticsSeriesPoint[] | null;
};

export const EMPTY_ANALYTICS_TOTALS: AnalyticsTotals = {
  income: 0,
  expense: 0,
  donation: 0,
  movements: 0,
};

export const categoryMetrics = ["gastos", "ingresos", "donaciones"] as const;
export type CategoryMetric = (typeof categoryMetrics)[number];

export const categoryMetricLabels: Record<CategoryMetric, string> = {
  gastos: "Gastos",
  ingresos: "Ingresos",
  donaciones: "Donaciones",
};

export function metricTransactionType(
  metric: CategoryMetric,
): "expense" | "income" | "donation" {
  if (metric === "ingresos") return "income";
  if (metric === "donaciones") return "donation";
  return "expense";
}

export function metricAmount(
  totals: AnalyticsTotals,
  metric: CategoryMetric,
): number {
  if (metric === "ingresos") return totals.income;
  if (metric === "donaciones") return totals.donation;
  return totals.expense;
}

export function categoryMetricAmount(
  category: AnalyticsCategory,
  metric: CategoryMetric,
): number {
  return metricAmount(category, metric);
}

export function categoryMetricPreviousAmount(
  category: AnalyticsCategory,
  metric: CategoryMetric,
): number {
  return metricAmount(category.previous, metric);
}

export function netBalance(totals: AnalyticsTotals): number {
  return totals.income - totals.expense - totals.donation;
}

/** Percentage of income kept after expenses and donations. Null without income. */
export function savingsRate(totals: AnalyticsTotals): number | null {
  if (totals.income <= 0) return null;
  return (netBalance(totals) / totals.income) * 100;
}

export function dailyAverage(total: number, days: number): number {
  if (days <= 0) return 0;
  return total / days;
}

export type Delta =
  | { kind: "percent"; value: number }
  | { kind: "new" }
  | { kind: "none" };

/**
 * Change against a comparable window. A zero base never produces infinity:
 * 0 → 0 is "—", 0 → something is "Nuevo", and a value falling to zero is
 * exactly −100 %. Negative bases are not expected for these magnitudes; they
 * are treated like an empty base instead of producing a misleading percentage.
 */
export function percentChange(current: number, previous: number): Delta {
  if (previous <= 0) {
    return current === 0 ? { kind: "none" } : { kind: "new" };
  }

  return {
    kind: "percent",
    value: ((current - previous) / previous) * 100,
  };
}

const percentFormatter = new Intl.NumberFormat("es-CO", {
  maximumFractionDigits: 1,
});

export function formatPercentValue(value: number): string {
  return `${percentFormatter.format(value).replace("-", "−")} %`;
}

export function formatDelta(delta: Delta): string {
  if (delta.kind === "new") return "Nuevo";
  if (delta.kind === "none") return "—";
  if (delta.value === 0) return "0 %";

  const sign = delta.value > 0 ? "+" : "−";
  return `${sign}${percentFormatter.format(Math.abs(delta.value))} %`;
}

/** Savings rate is already a percentage, so its change is in points. */
export function formatPointsDelta(current: number, previous: number): string {
  const value = current - previous;
  if (value === 0) return "0 pp";
  const sign = value > 0 ? "+" : "−";
  return `${sign}${percentFormatter.format(Math.abs(value))} pp`;
}

export type MetricDirection = "up" | "down" | "flat";

export function deltaDirection(
  current: number,
  previous: number,
): MetricDirection {
  if (current === previous) return "flat";
  return current > previous ? "up" : "down";
}

export type MetricTone = "income" | "expense" | "donation" | "neutral";

/**
 * Expenses invert the usual reading: spending more is bad (expense tone) and
 * spending less is good (income tone). Donations keep their own tone in both
 * directions; they are an outflow, not a failure. Income follows the ordinary
 * direction.
 */
export function deltaTone(
  metric: CategoryMetric,
  current: number,
  previous: number,
): MetricTone {
  if (current === previous) return "neutral";
  if (metric === "donaciones") return "donation";
  if (metric === "gastos") return current > previous ? "expense" : "income";
  return current > previous ? "income" : "expense";
}

const monthShortNames = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const;

function dateParts(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return { year, month, day };
}

/** "1 – 23 oct 2026", "28 sep – 3 oct 2026", "28 dic 2025 – 3 ene 2026". */
export function formatRangeLabel(from: string, to: string): string {
  const start = dateParts(from);
  const end = dateParts(to);
  const startMonth = monthShortNames[start.month - 1];
  const endMonth = monthShortNames[end.month - 1];

  if (from === to) {
    return `${start.day} ${startMonth} ${start.year}`;
  }

  if (start.year === end.year && start.month === end.month) {
    return `${start.day} – ${end.day} ${endMonth} ${end.year}`;
  }

  if (start.year === end.year) {
    return `${start.day} ${startMonth} – ${end.day} ${endMonth} ${end.year}`;
  }

  return `${start.day} ${startMonth} ${start.year} – ${end.day} ${endMonth} ${end.year}`;
}

export function formatBucketTick(
  start: string,
  bucket: "day" | "week" | "month",
): string {
  const { year, month, day } = dateParts(start);

  if (bucket === "month") {
    return `${monthShortNames[month - 1]} ${String(year).slice(2)}`;
  }

  return `${day} ${monthShortNames[month - 1]}`;
}

export function formatBucketLabel(
  start: string,
  bucket: "day" | "week" | "month",
): string {
  const { year, month, day } = dateParts(start);

  if (bucket === "month") {
    return `${monthShortNames[month - 1]} ${year}`;
  }

  if (bucket === "week") {
    return `Semana del ${day} ${monthShortNames[month - 1]} ${year}`;
  }

  return `${day} ${monthShortNames[month - 1]} ${year}`;
}

export type RankedCategory = {
  id: string | null;
  name: string;
  amount: number;
  previousAmount: number;
  movements: number;
};

/**
 * Categories with a positive amount in the selected metric, largest first.
 * Beyond `limit` rows the remainder is folded into "Otras": that row has no
 * comparable delta because its composition changes between windows.
 */
export function rankCategories(
  categories: AnalyticsCategory[],
  metric: CategoryMetric,
  limit = 12,
): { rows: RankedCategory[]; other: RankedCategory | null } {
  const ranked = categories
    .map((category) => ({
      id: category.id,
      name: category.name,
      amount: categoryMetricAmount(category, metric),
      previousAmount: categoryMetricPreviousAmount(category, metric),
      movements: category.movements,
    }))
    .filter((category) => category.amount > 0)
    .sort(
      (a, b) =>
        b.amount - a.amount || a.name.localeCompare(b.name, "es"),
    );

  if (ranked.length <= limit) {
    return { rows: ranked, other: null };
  }

  const rest = ranked.slice(limit);
  const other = rest.reduce<RankedCategory>(
    (total, category) => ({
      id: null,
      name: "Otras",
      amount: total.amount + category.amount,
      previousAmount: total.previousAmount + category.previousAmount,
      movements: total.movements + category.movements,
    }),
    {
      id: null,
      name: "Otras",
      amount: 0,
      previousAmount: 0,
      movements: 0,
    },
  );

  return { rows: ranked.slice(0, limit), other };
}

export function categoryShare(amount: number, total: number): number {
  if (total <= 0) return 0;
  return (amount / total) * 100;
}
