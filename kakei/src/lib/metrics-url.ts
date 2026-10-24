import type { CategoryMetric } from "@/lib/domain/metrics";
import type { PeriodPreset } from "@/lib/domain/periods";

export type MetricsHrefInput = {
  preset: PeriodPreset;
  accountId?: string | null;
  /** The currency the aggregates are computed for; omitted means COP. */
  currency?: string | null;
  metric?: CategoryMetric;
  /** A category id, "none" for the uncategorized bucket, or null to clear. */
  category?: string | null;
  page?: number;
  /**
   * Only a custom range needs its dates in the URL, but then every link has to
   * carry them: switching period, changing category type, drilling or paging
   * must not silently turn the range into "mes".
   */
  from?: string;
  to?: string;
};

/**
 * The URL is the only state /metricas keeps. Every link is shareable and
 * server-rendered: period, dates, account, currency, category type, drill and
 * page.
 */
export function metricsHref(input: MetricsHrefInput): string {
  const params = new URLSearchParams();
  params.set("p", input.preset);

  if (input.preset === "custom") {
    if (input.from) params.set("desde", input.from);
    if (input.to) params.set("hasta", input.to);
  }

  if (input.accountId) params.set("cta", input.accountId);
  if (input.currency) params.set("moneda", input.currency);
  if (input.metric) params.set("tipo", input.metric);
  if (input.category) params.set("cat", input.category);
  if (input.page && input.page > 1) params.set("page", String(input.page));

  return `/metricas?${params.toString()}`;
}
