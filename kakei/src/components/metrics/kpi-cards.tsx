import {
  dailyAverage,
  deltaDirection,
  deltaTone,
  formatDelta,
  formatPercentValue,
  formatPointsDelta,
  netBalance,
  percentChange,
  savingsRate,
  type AnalyticsTotals,
  type MetricDirection,
  type MetricTone,
} from "@/lib/domain/metrics";
import { formatMoney, formatSignedMoney } from "@/lib/domain/money";
import type { SupportedCurrency } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

import { DeltaBadge } from "./delta-badge";

type KpiItem = {
  label: string;
  value: string;
  valueClassName: string;
  hint: string;
  badge: string;
  badgeTone: MetricTone;
  badgeDirection: MetricDirection;
};

function buildItems(
  current: AnalyticsTotals,
  previous: AnalyticsTotals,
  days: number,
  currency: SupportedCurrency,
): KpiItem[] {
  const expenseDelta = percentChange(current.expense, previous.expense);
  const incomeDelta = percentChange(current.income, previous.income);

  const currentBalance = netBalance(current);
  const previousBalance = netBalance(previous);
  const balanceChange = currentBalance - previousBalance;

  const currentRate = savingsRate(current);
  const previousRate = savingsRate(previous);

  let savingsBadge = "—";
  let savingsTone: MetricTone = "neutral";
  let savingsDirection: MetricDirection = "flat";

  if (currentRate !== null && previousRate !== null) {
    savingsBadge = formatPointsDelta(currentRate, previousRate);
    savingsDirection = deltaDirection(currentRate, previousRate);
    savingsTone =
      currentRate === previousRate
        ? "neutral"
        : currentRate > previousRate
          ? "income"
          : "expense";
  } else if (currentRate !== null) {
    savingsBadge = "Nuevo";
    savingsTone = "income";
    savingsDirection = "up";
  }

  return [
    {
      label: "Gastos",
      value: formatMoney(current.expense, currency),
      valueClassName: "text-expense",
      hint: `Promedio diario: ${formatMoney(dailyAverage(current.expense, days), currency)}`,
      badge: formatDelta(expenseDelta),
      badgeTone: deltaTone("gastos", current.expense, previous.expense),
      badgeDirection: deltaDirection(current.expense, previous.expense),
    },
    {
      label: "Ingresos",
      value: formatMoney(current.income, currency),
      valueClassName: "text-income",
      hint:
        current.income > 0
          ? "Base para la tasa de ahorro"
          : "Sin ingresos en el período",
      badge: formatDelta(incomeDelta),
      badgeTone: deltaTone("ingresos", current.income, previous.income),
      badgeDirection: deltaDirection(current.income, previous.income),
    },
    {
      label: "Balance neto",
      value: formatMoney(currentBalance, currency),
      valueClassName:
        currentBalance < 0
          ? "text-expense"
          : currentBalance > 0
            ? "text-income"
            : "text-foreground",
      hint: "Ingresos − gastos − donaciones",
      // A balance can cross zero, so a percentage would mislead; the change is
      // shown as an amount.
      badge:
        balanceChange === 0
          ? "—"
          : formatSignedMoney(
              balanceChange,
              currency,
              balanceChange > 0 ? "income" : "expense",
            ),
      badgeTone:
        balanceChange === 0
          ? "neutral"
          : balanceChange > 0
            ? "income"
            : "expense",
      badgeDirection: deltaDirection(currentBalance, previousBalance),
    },
    {
      label: "Tasa de ahorro",
      value: currentRate === null ? "—" : formatPercentValue(currentRate),
      valueClassName:
        currentRate !== null && currentRate < 0
          ? "text-expense"
          : currentRate !== null && currentRate > 0
            ? "text-income"
            : "text-foreground",
      hint:
        current.income > 0
          ? "Del ingreso se conserva"
          : "Sin ingresos en el período",
      badge: savingsBadge,
      badgeTone: savingsTone,
      badgeDirection: savingsDirection,
    },
  ];
}

export function KpiCards({
  current,
  previous,
  days,
  comparisonLabel,
  currency,
}: {
  current: AnalyticsTotals;
  previous: AnalyticsTotals;
  days: number;
  comparisonLabel: string;
  currency: SupportedCurrency;
}) {
  const items = buildItems(current, previous, days, currency);

  return (
    <section aria-label="Indicadores del período">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border lg:grid-cols-4">
        {items.map((item) => (
          <div key={item.label} className="min-w-0 bg-card p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <dt className="text-[10.5px] font-medium tracking-[0.07em] text-muted-foreground uppercase">
                {item.label}
              </dt>
              <dd className="shrink-0">
                <DeltaBadge
                  label={item.badge}
                  direction={item.badgeDirection}
                  tone={item.badgeTone}
                  title={`Comparado con ${comparisonLabel}`}
                />
              </dd>
            </div>
            <dd
              className={cn(
                "mt-2.5 font-mono text-[17px] leading-tight tracking-[-0.02em] tabular-nums sm:text-[21px]",
                item.valueClassName,
              )}
            >
              {item.value}
            </dd>
            <dd className="mt-2 text-[11.5px] leading-5 text-muted-foreground">
              {item.hint}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2.5 text-[11px] text-muted-foreground">
        Comparado con {comparisonLabel}.
      </p>
    </section>
  );
}
