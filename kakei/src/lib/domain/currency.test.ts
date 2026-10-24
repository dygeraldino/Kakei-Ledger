import { describe, expect, it } from "vitest";

import {
  balancesByCurrency,
  currenciesInUse,
  isSupportedCurrency,
  netByCurrency,
  resolveCurrency,
  roundAmount,
} from "./currency";
import type { AccountBalance } from "./types";

function account(
  id: string,
  currency: AccountBalance["currency"],
  balance: number,
  archivedAt: string | null = null,
): AccountBalance {
  return {
    id,
    name: id,
    kind: "bank",
    currency,
    balance,
    openingBalance: 0,
    notes: null,
    archivedAt,
  };
}

describe("isSupportedCurrency", () => {
  it("accepts the closed currency list only", () => {
    expect(isSupportedCurrency("COP")).toBe(true);
    expect(isSupportedCurrency("USD")).toBe(true);
    expect(isSupportedCurrency("XXX")).toBe(false);
    expect(isSupportedCurrency(null)).toBe(false);
    expect(isSupportedCurrency(5)).toBe(false);
    expect(isSupportedCurrency("cop")).toBe(false);
  });
});

describe("currenciesInUse", () => {
  it("lists the currencies of active accounts in canonical order", () => {
    expect(
      currenciesInUse([
        account("usd", "USD", 10),
        account("cop", "COP", 10),
        account("eur", "EUR", 10),
      ]),
    ).toEqual(["COP", "USD", "EUR"]);
  });

  it("ignores closed accounts", () => {
    expect(
      currenciesInUse([
        account("cop", "COP", 10),
        account("usd", "USD", 10, "2026-01-01T00:00:00Z"),
      ]),
    ).toEqual(["COP"]);
  });
});

describe("resolveCurrency", () => {
  it("honours a valid request even when the user holds no such account", () => {
    expect(resolveCurrency("EUR", [account("cop", "COP", 10)])).toBe("EUR");
  });

  it("prefers COP when the user holds it", () => {
    expect(
      resolveCurrency(undefined, [
        account("usd", "USD", 10),
        account("cop", "COP", 10),
      ]),
    ).toBe("COP");
  });

  it("falls back to the first held currency when there is no COP account", () => {
    expect(
      resolveCurrency(null, [
        account("usd", "USD", 10),
        account("eur", "EUR", 10),
      ]),
    ).toBe("USD");
  });

  it("ignores an unsupported or malformed request", () => {
    expect(resolveCurrency("XXX", [account("cop", "COP", 10)])).toBe("COP");
    expect(resolveCurrency("", [account("cop", "COP", 10)])).toBe("COP");
  });

  it("returns COP with no accounts at all", () => {
    expect(resolveCurrency(undefined, [])).toBe("COP");
  });
});

describe("balancesByCurrency", () => {
  it("keeps one total per currency and never adds them together", () => {
    const groups = balancesByCurrency([
      account("cop-a", "COP", 1000),
      account("cop-b", "COP", 500),
      account("usd", "USD", 40),
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({ currency: "COP", total: 1500 });
    expect(groups[1]).toMatchObject({ currency: "USD", total: 40 });
  });

  it("sums decimal balances without float noise", () => {
    const [group] = balancesByCurrency([
      account("a", "USD", 0.1),
      account("b", "USD", 0.2),
    ]);

    expect(group.total).toBe(0.3);
  });

  it("skips currencies with no account and archived accounts by default", () => {
    expect(
      balancesByCurrency([account("usd", "USD", 10, "2026-01-01T00:00:00Z")]),
    ).toEqual([]);
  });

  it("includes archived accounts when asked", () => {
    const groups = balancesByCurrency(
      [account("usd", "USD", 10, "2026-01-01T00:00:00Z")],
      { includeArchived: true },
    );

    expect(groups).toEqual([
      expect.objectContaining({ currency: "USD", total: 10 }),
    ]);
  });
});

describe("netByCurrency", () => {
  it("nets movements per currency instead of across them", () => {
    expect(
      netByCurrency([
        { currency: "COP", signedAmount: -50000 },
        { currency: "USD", signedAmount: -100 },
        { currency: "COP", signedAmount: 20000 },
      ]),
    ).toEqual([
      { currency: "COP", total: -30000 },
      { currency: "USD", total: -100 },
    ]);
  });

  it("keeps a settled currency out of the result", () => {
    expect(
      netByCurrency([
        { currency: "COP", signedAmount: 100 },
        { currency: "COP", signedAmount: -100 },
      ]),
    ).toEqual([{ currency: "COP", total: 0 }]);
  });

  it("returns nothing for no movements", () => {
    expect(netByCurrency([])).toEqual([]);
  });
});

describe("roundAmount", () => {
  it("rounds to cents", () => {
    expect(roundAmount(0.1 + 0.2)).toBe(0.3);
    expect(roundAmount(-1.005)).toBe(-1);
  });
});
