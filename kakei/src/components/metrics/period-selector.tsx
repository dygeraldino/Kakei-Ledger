import Link from "next/link";

import type { CategoryMetric } from "@/lib/domain/metrics";
import {
  periodPresetLabels,
  selectablePeriodPresets,
  type PeriodPreset,
} from "@/lib/domain/periods";
import { metricsHref } from "@/lib/metrics-url";
import { cn } from "@/lib/utils";

export function PeriodSelector({
  preset,
  accountId,
  currency,
  metric,
  category,
}: {
  preset: PeriodPreset;
  accountId?: string;
  currency?: string;
  metric: CategoryMetric;
  category?: string;
}) {
  return (
    <nav aria-label="Período de análisis">
      <ul className="flex flex-wrap gap-1">
        {selectablePeriodPresets.map((option) => {
          const active = option === preset;

          return (
            <li key={option}>
              <Link
                href={metricsHref({
                  preset: option,
                  accountId,
                  currency,
                  metric,
                  category,
                })}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 items-center rounded-md border px-2.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                  active
                    ? "border-primary bg-primary font-medium text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-ring/40 hover:text-foreground",
                )}
              >
                {periodPresetLabels[option]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
