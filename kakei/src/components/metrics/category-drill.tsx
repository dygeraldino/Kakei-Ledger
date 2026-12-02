import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { TransactionList } from "@/components/finance/transaction-list";
import { Button } from "@/components/ui/button";
import {
  categoryMetricAmount,
  categoryMetricLabels,
  categoryMetricPreviousAmount,
  categoryMetrics,
  categoryShare,
  deltaDirection,
  deltaTone,
  formatDelta,
  formatPercentValue,
  percentChange,
  type AnalyticsCategory,
  type AnalyticsSeriesPoint,
  type CategoryMetric,
} from "@/lib/domain/metrics";
import { formatMoney } from "@/lib/domain/money";
import type { Bucket, PeriodPreset } from "@/lib/domain/periods";
import type { SupportedCurrency, TransactionDisplay } from "@/lib/domain/types";
import { metricsHref } from "@/lib/metrics-url";
import { cn } from "@/lib/utils";

import { DeltaBadge } from "./delta-badge";
import { CategoryTrendChart } from "./category-trend-chart";

export function CategoryDrill({
  categoryName,
  category,
  metric,
  periodTotal,
  series,
  bucket,
  preset,
  from,
  to,
  accountId,
  currency,
  categoryParam,
  rangeLabel,
  comparisonLabel,
  transactions,
  page,
  pageCount,
  total,
}: {
  categoryName: string;
  category: AnalyticsCategory | null;
  metric: CategoryMetric;
  periodTotal: number;
  series: AnalyticsSeriesPoint[];
  bucket: Bucket;
  preset: PeriodPreset;
  from: string;
  to: string;
  accountId?: string;
  currency: SupportedCurrency;
  categoryParam: string;
  rangeLabel: string;
  comparisonLabel: string;
  transactions: TransactionDisplay[];
  page: number;
  pageCount: number;
  total: number;
}) {
  const amount = category ? categoryMetricAmount(category, metric) : 0;
  const previousAmount = category
    ? categoryMetricPreviousAmount(category, metric)
    : 0;
  const delta = percentChange(amount, previousAmount);
  const share = categoryShare(amount, periodTotal);
  // The detail list filters by the selected type, so the movement count in
  // the card must answer the same question (the RPC row mixes donations into
  // an expense-kind category).
  const movements = total;

  return (
    <section
      id="detalle"
      aria-labelledby="metrics-drill"
      className="scroll-mt-24"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="metrics-drill"
            className="text-[15px] font-semibold text-foreground"
          >
            Detalle: {categoryName}
          </h2>
          <p className="mt-1 text-[11.5px] text-muted-foreground">
            {categoryMetricLabels[metric]} · {rangeLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="Tipo de movimiento"
            className="flex gap-0.5 rounded-lg border border-border bg-card p-1"
          >
            {categoryMetrics.map((option) => {
              const active = option === metric;

              return (
                <Link
                  key={option}
                  href={`${metricsHref({
                    preset,
                    from,
                    to,
                    accountId,
                    currency,
                    metric: option,
                    category: categoryParam,
                  })}#detalle`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex h-7 items-center rounded-md px-2.5 text-[12px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                    active
                      ? "bg-primary font-semibold text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                  )}
                >
                  {categoryMetricLabels[option]}
                </Link>
              );
            })}
          </div>

          <Button
            variant="ghost"
            size="sm"
            render={
              <Link
                href={metricsHref({ preset, from, to, accountId, currency, metric })}
              />
            }
            nativeButton={false}
          >
            Quitar filtro
          </Button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] lg:items-start">
        <div className="rounded-lg border border-border bg-card shadow-kcard p-4">
          <p className="text-[11.5px] text-muted-foreground">
            Total de {categoryMetricLabels[metric].toLowerCase()}
          </p>
          <p className="mt-1.5 font-mono text-2xl leading-none tabular-nums text-foreground">
            {formatMoney(amount, currency)}
          </p>

          <div className="mt-3 flex items-center gap-2">
            <DeltaBadge
              label={formatDelta(delta)}
              direction={deltaDirection(amount, previousAmount)}
              tone={deltaTone(metric, amount, previousAmount)}
              title={`Comparado con ${comparisonLabel}`}
            />
            <span className="text-[11.5px] text-muted-foreground">
              vs. {comparisonLabel}
            </span>
          </div>

          <dl className="mt-4 space-y-2 border-t border-border pt-3 text-[11.5px]">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted-foreground">Del total del período</dt>
              <dd className="font-mono tabular-nums text-foreground">
                {formatPercentValue(share)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted-foreground">Movimientos</dt>
              <dd className="font-mono tabular-nums text-foreground">
                {movements}
              </dd>
            </div>
          </dl>
        </div>

        <div className="min-w-0 rounded-lg border border-border bg-card shadow-kcard p-4">
          <CategoryTrendChart
            series={series}
            bucket={bucket}
            metric={metric}
            categoryName={categoryName}
            currency={currency}
          />
        </div>
      </div>

      <div className="mt-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-[13.5px] font-semibold text-foreground">Movimientos</h3>
          <p className="text-[11.5px] text-muted-foreground">
            {total === 1 ? "1 movimiento" : `${total} movimientos`}
          </p>
        </div>

        <div className="mt-2 rounded-lg border border-border bg-card shadow-kcard px-5">
          {transactions.length > 0 ? (
            <TransactionList transactions={transactions} showDate />
          ) : (
            <p className="py-7 text-sm text-muted-foreground">
              No hay movimientos de este tipo en la categoría durante el
              período.
            </p>
          )}
        </div>

        {pageCount > 1 && (
          <nav
            aria-label="Paginación de movimientos"
            className="mt-3 flex items-center justify-between gap-3 text-xs"
          >
            {page > 1 ? (
              <Link
                href={`${metricsHref({
                  preset,
                  from,
                  to,
                  accountId,
                  currency,
                  metric,
                  category: categoryParam,
                  page: page - 1,
                })}#detalle`}
                className="inline-flex items-center gap-1 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                <ChevronLeft className="size-3.5" aria-hidden="true" />
                Anterior
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 text-muted-foreground/50">
                <ChevronLeft className="size-3.5" aria-hidden="true" />
                Anterior
              </span>
            )}

            <span className="tabular-nums text-muted-foreground">
              Página {page} de {pageCount}
            </span>

            {page < pageCount ? (
              <Link
                href={`${metricsHref({
                  preset,
                  from,
                  to,
                  accountId,
                  currency,
                  metric,
                  category: categoryParam,
                  page: page + 1,
                })}#detalle`}
                className="inline-flex items-center gap-1 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Siguiente
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 text-muted-foreground/50">
                Siguiente
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </span>
            )}
          </nav>
        )}
      </div>
    </section>
  );
}
