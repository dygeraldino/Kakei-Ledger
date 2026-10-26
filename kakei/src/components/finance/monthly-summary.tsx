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
        <h2 className="text-[15px] font-semibold text-foreground">
          Resumen del mes{" "}
          <span className="font-normal text-muted-foreground">· {currency}</span>
        </h2>
        {action}
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-4">
        {items.map((item, index) => (
          <div
            key={item.label}
            className={cn(
              "min-w-0 px-4 py-4 sm:px-5",
              index === 3 ? "bg-accent/45" : "bg-card",
            )}
          >
            <dt
              className={cn(
                "truncate text-[11px] font-medium tracking-[0.07em] uppercase",
                index === 3 ? "text-brand" : "text-muted-foreground",
              )}
            >
              {item.label}
            </dt>
            <dd
              className={cn(
                "mt-2 font-mono text-[17px] leading-none tabular-nums sm:text-[19px]",
                item.className,
              )}
            >
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2.5 text-[11px] leading-5 text-muted-foreground">
        Las transferencias y los cambios de divisas no cuentan como ingreso ni
        gasto.
      </p>
    </section>
  );
}
