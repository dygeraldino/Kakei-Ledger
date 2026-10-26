import { formatDayLong, formatDayShort } from "@/lib/domain/dates";
import { netByCurrency } from "@/lib/domain/currency";
import { formatMoney } from "@/lib/domain/money";
import { groupTransactionsByDate } from "@/lib/domain/transactions";
import type { TransactionDisplay } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

import { TransactionActions } from "./transaction-actions";
import { TypeMark } from "./type-mark";

const amountTone: Record<TransactionDisplay["tone"], string> = {
  income: "text-income",
  expense: "text-expense",
  donation: "text-donation",
  transfer: "text-transfer",
  exchange: "text-transfer",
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
        <p className="truncate text-[13.5px] font-medium text-foreground">
          {transaction.title}
        </p>
        <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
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
              "font-mono text-[13.5px] whitespace-nowrap tabular-nums",
              amountTone[transaction.tone],
            )}
          >
            {transaction.amountLabel}
          </p>
          {transaction.exchangeRateLabel && (
            <p className="mt-0.5 text-[11px] whitespace-nowrap text-muted-foreground">
              {transaction.exchangeRateLabel}
            </p>
          )}
          {showDate && (
            <p className="mt-0.5 text-[11px] text-muted-foreground">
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
    <div className="space-y-8">
      {groups.map((group) => {
        // A day can mix currencies; each one keeps its own total instead of
        // being added into a single meaningless number.
        const dayTotals = netByCurrency(
          group.items.map((transaction) => ({
            currency: transaction.currency,
            signedAmount: transaction.signedAmount,
          })),
        ).filter((entry) => entry.total !== 0);

        return (
          <section key={group.date}>
            <div className="flex items-baseline justify-between gap-4 border-b border-border pb-2">
              <h2 className="text-[13.5px] font-semibold text-foreground">
                {formatDayLong(group.date)}
              </h2>
              <div className="flex flex-wrap items-baseline justify-end gap-x-3 gap-y-1">
                {dayTotals.length === 0 ? (
                  <span className="font-mono text-[11.5px] tabular-nums text-muted-foreground">
                    Sin cambio
                  </span>
                ) : (
                  dayTotals.map((entry) => (
                    <span
                      key={entry.currency}
                      className="font-mono text-[11.5px] whitespace-nowrap tabular-nums text-muted-foreground"
                    >
                      {`${entry.total > 0 ? "+" : "−"}${formatMoney(Math.abs(entry.total), entry.currency)}`}
                    </span>
                  ))
                )}
              </div>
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
