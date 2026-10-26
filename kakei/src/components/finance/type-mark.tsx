import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  HeartHandshake,
  Repeat,
  type LucideIcon,
} from "lucide-react";

import type { TransactionTone } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

const toneMeta: Record<
  TransactionTone,
  { icon: LucideIcon; className: string }
> = {
  income: { icon: ArrowDownLeft, className: "bg-income/10 text-income" },
  expense: { icon: ArrowUpRight, className: "bg-expense/10 text-expense" },
  donation: {
    icon: HeartHandshake,
    className: "bg-donation/10 text-donation",
  },
  transfer: {
    icon: ArrowLeftRight,
    className: "bg-transfer/10 text-transfer",
  },
  exchange: {
    icon: Repeat,
    className: "bg-transfer/10 text-transfer",
  },
};

export function TypeMark({
  tone,
  className,
}: {
  tone: TransactionTone;
  className?: string;
}) {
  const meta = toneMeta[tone];
  const Icon = meta.icon;

  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-lg",
        meta.className,
        className,
      )}
      aria-hidden="true"
    >
      <Icon className="size-4" strokeWidth={1.9} />
    </span>
  );
}
