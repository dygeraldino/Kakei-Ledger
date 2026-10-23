export const accountKinds = ["bank", "cash", "wallet"] as const;
export type AccountKind = (typeof accountKinds)[number];

export const categoryKinds = ["income", "expense"] as const;
export type CategoryKind = (typeof categoryKinds)[number];

/** A movement can carry up to this many tags; the form and the schema agree. */
export const MAX_TRANSACTION_TAGS = 10;

export const transactionTypes = [
  "income",
  "expense",
  "donation",
  "transfer",
] as const;
export type TransactionType = (typeof transactionTypes)[number];

export type AccountBalance = {
  id: string;
  name: string;
  kind: AccountKind;
  currency: string;
  balance: number;
  openingBalance: number;
  notes: string | null;
  archivedAt: string | null;
};

export type CategorySummary = {
  id: string;
  name: string;
  kind: CategoryKind;
  movements: number;
  archivedAt: string | null;
};

export type TagSummary = {
  id: string;
  name: string;
  movements: number;
  archivedAt: string | null;
};

export type TransactionTag = {
  id: string;
  name: string;
};

export type TransactionRow = {
  id: string;
  type: TransactionType;
  amount: number;
  occurredOn: string;
  note: string | null;
  accountId: string;
  counterpartAccountId: string | null;
  categoryId: string | null;
  tags: TransactionTag[];
};

export type MonthlySummary = {
  income: number;
  expenses: number;
  donations: number;
  movements: number;
};

export type TransactionTone = "income" | "expense" | "donation" | "transfer";

export type TransactionDisplay = {
  id: string;
  type: TransactionType;
  tone: TransactionTone;
  title: string;
  subtitle: string;
  note: string | null;
  date: string;
  amount: number;
  signedAmount: number;
  amountLabel: string;
  accountId: string;
  counterpartAccountId: string | null;
  categoryId: string | null;
  tags: TransactionTag[];
};

export const EMPTY_MONTHLY_SUMMARY: MonthlySummary = {
  income: 0,
  expenses: 0,
  donations: 0,
  movements: 0,
};
