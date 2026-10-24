import { z } from "zod";

import {
  categoryMetrics,
  type AnalyticsSeriesPoint,
  type AnalyticsTotals,
  type CategoryMetric,
  type PeriodAnalytics,
} from "@/lib/domain/metrics";
import { periodPresets } from "@/lib/domain/periods";
import { supportedCurrencies } from "@/lib/domain/types";

export const periodPresetSchema = z.enum(periodPresets);
export const categoryMetricSchema = z.enum(categoryMetrics);
export const currencySchema = z.enum(supportedCurrencies);

/**
 * URL state for /metricas. Invalid manual input falls back instead of throwing
 * a 500: period to "mes", metric to "gastos", unknown ids are dropped.
 */
export const metricsSearchParamsSchema = z.object({
  p: periodPresetSchema.catch("mes").default("mes"),
  desde: z.iso.date().optional().catch(undefined),
  hasta: z.iso.date().optional().catch(undefined),
  cta: z.uuid().optional().catch(undefined),
  // Aggregates are always computed for a single currency. A missing or unknown
  // value falls back to the user's default currency inside the page.
  moneda: currencySchema.optional().catch(undefined),
  tipo: categoryMetricSchema.catch("gastos").default("gastos"),
  cat: z
    .union([z.uuid(), z.literal("none")])
    .optional()
    .catch(undefined),
  page: z.coerce.number().int().min(1).catch(1).default(1),
});

export type MetricsSearchParams = z.infer<typeof metricsSearchParamsSchema>;

const totalsSchema = z.object({
  income: z.number(),
  expense: z.number(),
  donation: z.number(),
  movements: z.number().int(),
});

const seriesPointSchema = totalsSchema.extend({
  start: z.string(),
});

const categorySchema = z.object({
  id: z.string().nullable(),
  name: z.string(),
  income: z.number(),
  expense: z.number(),
  donation: z.number(),
  movements: z.number().int(),
  prev_income: z.number(),
  prev_expense: z.number(),
  prev_donation: z.number(),
  prev_movements: z.number().int(),
});

/**
 * Shape returned by public.get_period_analytics(). Validating here keeps a
 * database-side rename or a partial payload from leaking into the UI.
 */
export const analyticsResponseSchema = z.object({
  current: totalsSchema,
  previous: totalsSchema,
  series: z.array(seriesPointSchema),
  categories: z.array(categorySchema),
  category_series: z.array(seriesPointSchema).nullable(),
});

export type AnalyticsResponse = z.infer<typeof analyticsResponseSchema>;

export function mapAnalyticsResponse(
  response: AnalyticsResponse,
): PeriodAnalytics {
  const totals = (value: z.infer<typeof totalsSchema>): AnalyticsTotals => ({
    income: value.income,
    expense: value.expense,
    donation: value.donation,
    movements: value.movements,
  });

  const series = (points: AnalyticsSeriesPoint[]) =>
    points.map((point) => ({
      start: point.start,
      ...totals(point),
    }));

  return {
    current: totals(response.current),
    previous: totals(response.previous),
    series: series(response.series),
    categories: response.categories.map((category) => ({
      id: category.id,
      name: category.name,
      income: category.income,
      expense: category.expense,
      donation: category.donation,
      movements: category.movements,
      previous: {
        income: category.prev_income,
        expense: category.prev_expense,
        donation: category.prev_donation,
        movements: category.prev_movements,
      },
    })),
    categorySeries: response.category_series
      ? series(response.category_series)
      : null,
  };
}

export function categoryParamToDrill(
  category: MetricsSearchParams["cat"],
): { categoryId: string | null; uncategorized: boolean } | undefined {
  if (!category) return undefined;
  if (category === "none") {
    return { categoryId: null, uncategorized: true };
  }
  return { categoryId: category, uncategorized: false };
}

export function isCategoryMetric(value: string): value is CategoryMetric {
  return (categoryMetrics as readonly string[]).includes(value);
}
