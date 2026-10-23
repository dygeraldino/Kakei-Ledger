import {
  ArrowDownRight,
  ArrowUpRight,
  Minus,
  Sparkles,
} from "lucide-react";

import type { MetricDirection, MetricTone } from "@/lib/domain/metrics";
import { cn } from "@/lib/utils";

const toneClasses: Record<MetricTone, string> = {
  income: "bg-income/10 text-income",
  expense: "bg-expense/10 text-expense",
  donation: "bg-donation/10 text-donation",
  neutral: "bg-muted text-muted-foreground",
};

const directionIcons = {
  up: ArrowUpRight,
  down: ArrowDownRight,
  flat: Minus,
} as const;

export function DeltaBadge({
  label,
  direction,
  tone,
  title,
  className,
}: {
  label: string;
  direction: MetricDirection;
  tone: MetricTone;
  title?: string;
  className?: string;
}) {
  if (label === "Nuevo") {
    return (
      <span
        title={title}
        className={cn(
          "inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-medium tabular-nums",
          toneClasses[tone],
          className,
        )}
      >
        <Sparkles className="size-3" aria-hidden="true" />
        Nuevo
      </span>
    );
  }

  const Icon = directionIcons[direction];

  return (
    <span
      title={title}
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-medium tabular-nums",
        toneClasses[tone],
        className,
      )}
    >
      {label === "—" ? (
        <Minus className="size-3" aria-hidden="true" />
      ) : (
        <Icon className="size-3" aria-hidden="true" />
      )}
      {label}
    </span>
  );
}
