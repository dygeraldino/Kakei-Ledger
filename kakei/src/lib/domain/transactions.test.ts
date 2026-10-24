import { describe, expect, it } from "vitest";

import {
  describeTransactions,
  exchangeRate,
  formatExchangeRate,
  toTransactionDisplay,
} from "./transactions";
import type {
  AccountBalance,
  CategorySummary,
  SupportedCurrency,
  TransactionRow,
} from "./types";

function account(
  id: string,
  currency: SupportedCurrency,
  name = id,
): AccountBalance {
  return {
    id,
    name,
    kind: "bank",
    currency,
    balance: 0,
    openingBalance: 0,
    notes: null,
    archivedAt: null,
  };
}

function row(overrides: Partial<TransactionRow>): TransactionRow {
  return {
    id: "movement-1",
    type: "expense",
    amount: 100,
    counterpartAmount: null,
    occurredOn: "2026-10-23",
    note: null,
    accountId: "usd",
    counterpartAccountId: null,
    categoryId: null,
    tags: [],
    ...overrides,
  };
}

const accounts = [
  account("usd", "USD", "Dólares"),
  account("cop", "COP", "Bancolombia"),
];
const categories: CategorySummary[] = [];

describe("exchangeRate", () => {
  it("divides the credited amount by the debited one", () => {
    expect(exchangeRate(100, 390000)).toBe(3900);
  });

  it("returns null when either side is missing or not positive", () => {
    expect(exchangeRate(100, null)).toBeNull();
    expect(exchangeRate(0, 390000)).toBeNull();
    expect(exchangeRate(100, 0)).toBeNull();
  });
});

describe("formatExchangeRate", () => {
  it("keeps up to four decimals for a real market rate", () => {
    expect(formatExchangeRate(3912.4573)).toBe("3.912,4573");
  });
});

describe("toTransactionDisplay on an exchange", () => {
  const display = toTransactionDisplay(
    row({
      type: "exchange",
      amount: 100,
      counterpartAmount: 390000,
      accountId: "usd",
      counterpartAccountId: "cop",
    }),
    new Map(accounts.map((item) => [item.id, item])),
    new Map(),
  );

  it("shows what left and what arrived, each in its own currency", () => {
    expect(display.amountLabel).toContain("→");
    expect(display.amountLabel).toContain("100,00");
    expect(display.amountLabel).toContain("390.000");
  });

  it("names both accounts and both currencies in the subtitle", () => {
    expect(display.subtitle).toContain("Dólares (USD)");
    expect(display.subtitle).toContain("Bancolombia (COP)");
  });

  it("derives the rate label from the two amounts", () => {
    expect(display.exchangeRateLabel).toBe("1 USD = 3.900,00 COP");
  });

  it("is neutral in the ledger totals", () => {
    expect(display.signedAmount).toBe(0);
    expect(display.tone).toBe("exchange");
  });

  it("does not guess a currency when the destination account is unknown", () => {
    const orphan = toTransactionDisplay(
      row({
        type: "exchange",
        amount: 100,
        counterpartAmount: 390000,
        accountId: "usd",
        counterpartAccountId: "missing",
      }),
      new Map(accounts.map((item) => [item.id, item])),
      new Map(),
    );

    expect(orphan.exchangeRateLabel).toBeNull();
    expect(orphan.amountLabel).not.toContain("→");
    expect(orphan.amountLabel).toContain("100,00");
  });
});

describe("toTransactionDisplay on the other types", () => {
  const accountsById = new Map(accounts.map((item) => [item.id, item]));

  it("labels a COP expense with its currency and a negative sign", () => {
    const display = toTransactionDisplay(
      row({ type: "expense", amount: 50000, accountId: "cop" }),
      accountsById,
      new Map(),
    );

    expect(display.amountLabel.startsWith("−")).toBe(true);
    expect(display.subtitle).toContain("COP");
    expect(display.signedAmount).toBe(-50000);
  });

  it("keeps a transfer unsigned and without a rate", () => {
    const display = toTransactionDisplay(
      row({ type: "transfer", amount: 50000, accountId: "cop", counterpartAccountId: "cop" }),
      accountsById,
      new Map(),
    );

    expect(display.exchangeRateLabel).toBeNull();
    expect(display.signedAmount).toBe(0);
    expect(display.title).toContain("Transferencia");
  });
});

describe("describeTransactions", () => {
  it("resolves account names and currencies in one pass", () => {
    const [display] = describeTransactions(
      [
        row({
          type: "exchange",
          amount: 100,
          counterpartAmount: 390000,
          accountId: "usd",
          counterpartAccountId: "cop",
        }),
      ],
      accounts,
      categories,
    );

    expect(display.title).toContain("Bancolombia");
    expect(display.currency).toBe("USD");
    expect(display.counterpartCurrency).toBe("COP");
  });
});
