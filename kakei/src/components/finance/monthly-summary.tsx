import type { ReactNode } from "react";

import { formatMoney } from "@/lib/domain/money";
import type { MonthlySummary, SupportedCurrency } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

/**
 * One month, one currency. The aggregates come from monthly_summaries, which
 * groups by currency in Postgres, so a strip never adds COP and USD together.
 */
export function MonthlySummaryStrip({
  summary,
  currency,
  action,
}: {
  summary: MonthlySummary;
  currency: SupportedCurrency;
  action?: ReactNode;
}) {
  const balance = summary.income - summary.expenses - summary.donations;

  const items = [
    {
      label: "Ingresos",
      value: formatMoney(summary.income, currency),
      className: "text-income",
    },
    {
      label: "Gastos",
      value: formatMoney(summary.expenses, currency),
      className: "text-expense",
    },
    {
      label: "Donaciones",
      value: formatMoney(summary.donations, currency),
      className: "text-donation",
    },
    {
      label: "Balance del mes",
      value: formatMoney(balance, currency),
      className: balance < 0 ? "text-expense" : "text-foreground",
    },
  ];

  return (
    <section aria-label={`Resumen del mes en ${currency}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-medium text-foreground">
          Resumen del mes{" "}
          <span className="font-normal text-muted-foreground">· {currency}</span>
        </h2>
        {action}
      </div>

      <dl className="mt-2 grid grid-cols-2 border-y border-border lg:grid-cols-4">
        {items.map((item, index) => (
          <div
            key={item.label}
            className={cn(
              "px-4 py-4",
              index === 0 && "border-r border-b border-border lg:border-b-0",
              index === 1 && "border-b border-border lg:border-r lg:border-b-0",
              index === 2 && "border-r border-border",
            )}
          >
            <dt className="text-xs text-muted-foreground">{item.label}</dt>
            <dd
              className={cn(
                "mt-1 font-mono text-lg tabular-nums",
                item.className,
              )}
            >
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">
        Las transferencias y los cambios de divisas no cuentan como ingreso ni
        gasto.
      </p>
    </section>
  );
}
