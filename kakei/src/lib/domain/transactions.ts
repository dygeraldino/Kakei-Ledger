import { transactionTypeLabels } from "@/lib/domain/labels";
import { formatMoney, formatSignedMoney } from "@/lib/domain/money";
import type {
  AccountBalance,
  CategorySummary,
  SupportedCurrency,
  TransactionDisplay,
  TransactionRow,
  TransactionTone,
} from "@/lib/domain/types";

function toneFor(type: TransactionRow["type"]): TransactionTone {
  if (type === "income") return "income";
  if (type === "expense") return "expense";
  if (type === "donation") return "donation";
  if (type === "exchange") return "exchange";
  return "transfer";
}

function directionFor(
  type: TransactionRow["type"],
): "income" | "expense" | "none" {
  if (type === "income") return "income";
  if (type === "transfer" || type === "exchange") return "none";
  return "expense";
}

/**
 * The rate of an exchange, derived from the two stored amounts and never
 * persisted. Display only: the ledger keeps the amounts, not the rate.
 */
export function exchangeRate(
  amount: number,
  counterpartAmount: number | null,
): number | null {
  if (counterpartAmount === null || amount <= 0 || counterpartAmount <= 0) {
    return null;
  }

  return counterpartAmount / amount;
}

/** Rates need more precision than an amount: 1 USD = 3.912,4573 COP. */
export function formatExchangeRate(rate: number): string {
  return rate.toLocaleString("es-CO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
}

/**
 * Turns a ledger row into the sentence the interface shows. Pure and reusable
 * so the dashboard and the movements page describe the same row identically.
 */
export function toTransactionDisplay(
  transaction: TransactionRow,
  accountsById: Map<string, AccountBalance>,
  categoriesById: Map<string, CategorySummary>,
): TransactionDisplay {
  const sourceAccount = accountsById.get(transaction.accountId);
  const destAccount = transaction.counterpartAccountId
    ? accountsById.get(transaction.counterpartAccountId)
    : null;

  const srcCurrency: SupportedCurrency = sourceAccount?.currency ?? "COP";
  const dstCurrency: SupportedCurrency | null = destAccount?.currency ?? null;

  const accountName = sourceAccount?.name ?? "Cuenta";
  const counterpartName = destAccount?.name ?? "otra cuenta";
  const categoryName = transaction.categoryId
    ? (categoriesById.get(transaction.categoryId)?.name ?? null)
    : null;

  let title: string;
  let subtitle: string;
  let amountLabel: string;
  let exchangeRateLabel: string | null = null;

  if (transaction.type === "exchange") {
    const counterpart = transaction.counterpartAmount;
    title = `Cambio de divisas a ${counterpartName}`;

    if (dstCurrency && counterpart !== null) {
      subtitle = `${accountName} (${srcCurrency}) → ${counterpartName} (${dstCurrency})`;
      amountLabel = `${formatSignedMoney(transaction.amount, srcCurrency, "expense")} → ${formatSignedMoney(counterpart, dstCurrency, "income")}`;

      const rate = exchangeRate(transaction.amount, counterpart);
      if (rate !== null) {
        exchangeRateLabel = `1 ${srcCurrency} = ${formatExchangeRate(rate)} ${dstCurrency}`;
      }
    } else {
      // The destination account is unknown here, so stating a currency for the
      // credit would be a guess. Show only the guaranteed side of the exchange.
      subtitle = `${accountName} (${srcCurrency}) → ${counterpartName}`;
      amountLabel = formatSignedMoney(
        transaction.amount,
        srcCurrency,
        "expense",
      );
    }
  } else if (transaction.type === "transfer") {
    title = `Transferencia a ${counterpartName}`;
    subtitle = `${accountName} → ${counterpartName}`;
    amountLabel = formatMoney(transaction.amount, srcCurrency);
  } else {
    title = categoryName ?? transactionTypeLabels[transaction.type];
    subtitle = `${accountName} · ${srcCurrency}`;
    const direction = directionFor(transaction.type);
    amountLabel = formatSignedMoney(transaction.amount, srcCurrency, direction);
  }

  const direction = directionFor(transaction.type);

  return {
    id: transaction.id,
    type: transaction.type,
    tone: toneFor(transaction.type),
    title,
    subtitle,
    note: transaction.note,
    date: transaction.occurredOn,
    amount: transaction.amount,
    counterpartAmount: transaction.counterpartAmount,
    signedAmount:
      direction === "income"
        ? transaction.amount
        : direction === "expense"
          ? -transaction.amount
          : 0,
    amountLabel,
    currency: srcCurrency,
    counterpartCurrency: dstCurrency,
    exchangeRateLabel,
    accountId: transaction.accountId,
    counterpartAccountId: transaction.counterpartAccountId,
    categoryId: transaction.categoryId,
    tags: transaction.tags,
  };
}

/** Hydrates ledger rows with the names the interface needs, in one pass. */
export function describeTransactions(
  transactions: TransactionRow[],
  accounts: AccountBalance[],
  categories: CategorySummary[],
): TransactionDisplay[] {
  const accountsById = new Map(
    accounts.map((account) => [account.id, account]),
  );
  const categoriesById = new Map(
    categories.map((category) => [category.id, category]),
  );

  return transactions.map((transaction) =>
    toTransactionDisplay(transaction, accountsById, categoriesById),
  );
}

export function groupTransactionsByDate(
  transactions: TransactionDisplay[],
): Array<{ date: string; items: TransactionDisplay[] }> {
  const groups = new Map<string, TransactionDisplay[]>();

  for (const transaction of transactions) {
    const group = groups.get(transaction.date);
    if (group) {
      group.push(transaction);
    } else {
      groups.set(transaction.date, [transaction]);
    }
  }

  return Array.from(groups, ([date, items]) => ({ date, items }));
}
