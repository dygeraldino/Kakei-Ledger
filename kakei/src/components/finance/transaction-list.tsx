import { formatDayLong, formatDayShort } from "@/lib/domain/dates";
import { formatCop } from "@/lib/domain/money";
import { groupTransactionsByDate } from "@/lib/domain/transactions";
import type { TransactionDisplay } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

import { TransactionActions } from "./transaction-actions";
import { TypeMark } from "./type-mark";

const amountTone: Record<TransactionDisplay["tone"], string> = {
  income: "text-income",
  expense: "text-expense",
  donation: "text-donation",
  transfer: "text-foreground",
};

function TransactionRow({
  transaction,
  showDate,
  showActions,
}: {
  transaction: TransactionDisplay;
  showDate: boolean;
  showActions: boolean;
}) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 py-3">
      <TypeMark tone={transaction.tone} />

      <div className="min-w-0 pt-0.5">
        <p className="truncate text-sm font-medium text-foreground">
          {transaction.title}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {transaction.subtitle}
          {transaction.note ? ` · ${transaction.note}` : ""}
        </p>
        {transaction.tags.length > 0 && (
          <ul
            className="mt-1.5 flex flex-wrap gap-1"
            aria-label="Etiquetas del movimiento"
          >
            {transaction.tags.map((tag) => (
              <li
                key={tag.id}
                className="inline-flex max-w-full items-center rounded-full border border-border/80 bg-muted/40 px-1.5 py-px text-[10px] leading-4 text-muted-foreground"
              >
                <span className="truncate">{tag.name}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-start gap-1">
        <div className="pt-0.5 text-right">
          <p
            className={cn(
              "font-mono text-sm tabular-nums",
              amountTone[transaction.tone],
            )}
          >
            {transaction.amountLabel}
          </p>
          {showDate && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {formatDayShort(transaction.date)}
            </p>
          )}
        </div>

        {showActions && (
          <div className="-mt-1 -mr-1.5">
            <TransactionActions transaction={transaction} />
          </div>
        )}
      </div>
    </li>
  );
}

export function TransactionList({
  transactions,
  showDate = false,
  showActions = false,
}: {
  transactions: TransactionDisplay[];
  showDate?: boolean;
  showActions?: boolean;
}) {
  return (
    <ul className="divide-y divide-border/70">
      {transactions.map((transaction) => (
        <TransactionRow
          key={transaction.id}
          transaction={transaction}
          showDate={showDate}
          showActions={showActions}
        />
      ))}
    </ul>
  );
}

export function TransactionGroupList({
  transactions,
  showActions = false,
}: {
  transactions: TransactionDisplay[];
  showActions?: boolean;
}) {
  const groups = groupTransactionsByDate(transactions);

  return (
    <div className="space-y-7">
      {groups.map((group) => {
        const dayTotal = group.items.reduce(
          (total, transaction) => total + transaction.signedAmount,
          0,
        );

        return (
          <section key={group.date}>
            <div className="flex items-baseline justify-between gap-4 border-b border-border pb-2">
              <h2 className="text-sm font-medium text-foreground">
                {formatDayLong(group.date)}
              </h2>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {dayTotal === 0
                  ? "Sin cambio"
                  : `${dayTotal > 0 ? "+" : "−"}${formatCop(Math.abs(dayTotal))}`}
              </span>
            </div>
            <TransactionList
              transactions={group.items}
              showActions={showActions}
            />
          </section>
        );
      })}
    </div>
  );
}
