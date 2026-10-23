import { formatSignedCop } from "@/lib/domain/money";
import { transactionTypeLabels } from "@/lib/domain/labels";
import type {
  AccountBalance,
  CategorySummary,
  TransactionDisplay,
  TransactionRow,
  TransactionTone,
} from "@/lib/domain/types";

function toneFor(type: TransactionRow["type"]): TransactionTone {
  if (type === "income") return "income";
  if (type === "expense") return "expense";
  if (type === "donation") return "donation";
  return "transfer";
}

function directionFor(type: TransactionRow["type"]): "income" | "expense" | "none" {
  if (type === "income") return "income";
  if (type === "transfer") return "none";
  return "expense";
}

/**
 * Turns a ledger row into the sentence the interface shows. Pure and reusable
 * so the dashboard and the movements page describe the same row identically.
 */
export function toTransactionDisplay(
  transaction: TransactionRow,
  accountsById: Map<string, string>,
  categoriesById: Map<string, CategorySummary>,
): TransactionDisplay {
  const accountName = accountsById.get(transaction.accountId) ?? "Cuenta";
  const counterpartName = transaction.counterpartAccountId
    ? (accountsById.get(transaction.counterpartAccountId) ?? "Cuenta")
    : null;
  const categoryName = transaction.categoryId
    ? (categoriesById.get(transaction.categoryId)?.name ?? null)
    : null;

  let title: string;
  let subtitle: string;

  if (transaction.type === "transfer") {
    title = `Transferencia a ${counterpartName ?? "otra cuenta"}`;
    subtitle = `${accountName} → ${counterpartName ?? "otra cuenta"}`;
  } else {
    title = categoryName ?? transactionTypeLabels[transaction.type];
    subtitle = accountName;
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
    signedAmount:
      direction === "income"
        ? transaction.amount
        : direction === "expense"
          ? -transaction.amount
          : 0,
    amountLabel: formatSignedCop(transaction.amount, direction),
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
    accounts.map((account) => [account.id, account.name]),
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
