import Link from "next/link";
import { ChevronRight } from "lucide-react";

import {
  categoryMetricLabels,
  categoryShare,
  categoryMetrics,
  deltaDirection,
  deltaTone,
  formatDelta,
  formatPercentValue,
  percentChange,
  rankCategories,
  type AnalyticsCategory,
  type CategoryMetric,
} from "@/lib/domain/metrics";
import { formatMoney } from "@/lib/domain/money";
import type { PeriodPreset } from "@/lib/domain/periods";
import type { SupportedCurrency } from "@/lib/domain/types";
import { metricsHref } from "@/lib/metrics-url";
import { cn } from "@/lib/utils";

import { DeltaBadge } from "./delta-badge";

const barTone: Record<CategoryMetric, string> = {
  gastos: "bg-expense",
  ingresos: "bg-income",
  donaciones: "bg-donation",
};

export function CategoryBars({
  categories,
  metric,
  total,
  preset,
  from,
  to,
  accountId,
  currency,
  selectedCategory,
  rangeLabel,
}: {
  categories: AnalyticsCategory[];
  metric: CategoryMetric;
  total: number;
  preset: PeriodPreset;
  from: string;
  to: string;
  accountId?: string;
  currency: SupportedCurrency;
  selectedCategory?: string;
  rangeLabel: string;
}) {
  const { rows, other } = rankCategories(categories, metric, 12);
  const typeLabel = categoryMetricLabels[metric];

  return (
    <section aria-labelledby="metrics-categories">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="metrics-categories"
            className="text-[15px] font-semibold text-foreground"
          >
            {typeLabel} por categoría
          </h2>
          <p className="mt-1 text-[11.5px] text-muted-foreground">{rangeLabel}</p>
        </div>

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
                href={metricsHref({ preset, from, to, accountId, currency, metric: option })}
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
      </div>

      <div className="mt-3 rounded-lg border border-border bg-card px-4 shadow-kcard">
        {rows.length === 0 ? (
          <p className="py-8 text-sm text-muted-foreground">
            Sin {typeLabel.toLowerCase()} en este período.
          </p>
        ) : (
          <ul className="divide-y divide-border/70">
            {rows.map((row) => {
              const share = categoryShare(row.amount, total);
              const href = `${metricsHref({
                preset,
                from,
                to,
                accountId,
                currency,
                metric,
                category: row.id ?? "none",
              })}#detalle`;
              const selected =
                selectedCategory !== undefined &&
                selectedCategory === (row.id ?? "none");
              const delta = percentChange(row.amount, row.previousAmount);

              return (
                <li key={row.id ?? "none"}>
                  <Link
                    href={href}
                    className={cn(
                      "group -mx-4 grid gap-2 px-4 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50",
                      selected ? "bg-muted/70" : "hover:bg-muted/40",
                    )}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-[13.5px] font-medium text-foreground">
                        {row.name}
                      </span>
                      <span className="shrink-0 font-mono text-[13.5px] tabular-nums text-foreground">
                        {formatMoney(row.amount, currency)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            "h-full rounded-full",
                            barTone[metric],
                          )}
                          style={{ width: `${Math.max(share, 2)}%` }}
                        />
                      </div>
                      <span className="w-12 shrink-0 text-right text-[11.5px] tabular-nums text-muted-foreground">
                        {formatPercentValue(share)}
                      </span>
                      <DeltaBadge
                        label={formatDelta(delta)}
                        direction={deltaDirection(
                          row.amount,
                          row.previousAmount,
                        )}
                        tone={deltaTone(metric, row.amount, row.previousAmount)}
                        title="Comparado con el período anterior"
                        className="w-20 justify-end whitespace-nowrap"
                      />
                      <ChevronRight
                        className={cn(
                          "size-3.5 shrink-0 text-muted-foreground transition-opacity",
                          selected ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                        )}
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                </li>
              );
            })}

            {other && (
              <li>
                <div className="-mx-4 grid gap-2 px-4 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-[13.5px] font-medium text-foreground">
                      {other.name}
                    </span>
                    <span className="shrink-0 font-mono text-[13.5px] tabular-nums text-foreground">
                      {formatMoney(other.amount, currency)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn("h-full rounded-full", barTone[metric])}
                        style={{
                          width: `${Math.max(categoryShare(other.amount, total), 2)}%`,
                        }}
                      />
                    </div>
                    <span className="w-12 shrink-0 text-right text-[11.5px] tabular-nums text-muted-foreground">
                      {formatPercentValue(categoryShare(other.amount, total))}
                    </span>
                    <span
                      className="w-20 shrink-0 text-right text-[11px] text-muted-foreground"
                      title="La composición de Otras cambia entre períodos, así que no se compara"
                    >
                      —
                    </span>
                  </div>
                </div>
              </li>
            )}
          </ul>
        )}
      </div>

      <p className="mt-2 text-xs leading-5 text-muted-foreground">
        Toca una categoría para ver su evolución y sus movimientos en el
        período. La fila «Sin categoría» agrupa los movimientos sin
        clasificar.
      </p>
    </section>
  );
}
