import { formatCop } from "@/lib/domain/money";
import type { MonthlySummary } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

export function MonthlySummaryStrip({
  summary,
}: {
  summary: MonthlySummary;
}) {
  const balance = summary.income - summary.expenses - summary.donations;

  const items = [
    {
      label: "Ingresos",
      value: formatCop(summary.income),
      className: "text-income",
    },
    {
      label: "Gastos",
      value: formatCop(summary.expenses),
      className: "text-expense",
    },
    {
      label: "Donaciones",
      value: formatCop(summary.donations),
      className: "text-donation",
    },
    {
      label: "Balance del mes",
      value: formatCop(balance),
      className: balance < 0 ? "text-expense" : "text-foreground",
    },
  ];

  return (
    <section aria-label="Resumen del mes">
      <dl className="grid grid-cols-2 border-y border-border lg:grid-cols-4">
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
        Las transferencias entre tus cuentas no cuentan como ingreso ni gasto.
      </p>
    </section>
  );
}
