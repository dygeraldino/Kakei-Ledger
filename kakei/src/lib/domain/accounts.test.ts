import { describe, expect, it } from "vitest";

import { closingAction, closingMove, impliedOpening } from "./accounts";
import type { AccountBalance, SupportedCurrency } from "./types";

function account(
  id: string,
  currency: SupportedCurrency,
  { balance = 100, archivedAt = null }: { balance?: number; archivedAt?: string | null } = {},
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

describe("closingMove", () => {
  it("prefers a transfer when another account shares the currency", () => {
    const euro = account("eur", "EUR");
    const target = account("eur-2", "EUR");

    expect(closingMove(euro, [account("usd", "USD"), target])).toEqual({
      kind: "transfer",
      target,
    });
  });

  it("falls back to an exchange when no account shares the currency", () => {
    const euro = account("eur", "EUR");
    const usd = account("usd", "USD");

    expect(closingMove(euro, [usd, account("cop", "COP")])).toEqual({
      kind: "exchange",
      target: usd,
    });
  });

  it("reports no move when the account is the only one", () => {
    expect(closingMove(account("eur", "EUR"), [])).toEqual({ kind: "none" });
  });

  it("never targets itself or an archived account", () => {
    const euro = account("eur", "EUR");

    expect(
      closingMove(euro, [
        euro,
        account("eur-old", "EUR", { archivedAt: "2026-01-01T00:00:00Z" }),
      ]),
    ).toEqual({ kind: "none" });

    expect(
      closingMove(euro, [
        account("eur-old", "EUR", { archivedAt: "2026-01-01T00:00:00Z" }),
        account("cop", "COP"),
      ]),
    ).toEqual({ kind: "exchange", target: account("cop", "COP") });
  });

  it("keeps the first peer of each kind", () => {
    const euro = account("eur", "EUR");
    const firstCop = account("cop-1", "COP");

    expect(closingMove(euro, [firstCop, account("cop-2", "COP")])).toEqual({
      kind: "exchange",
      target: firstCop,
    });
  });
});

describe("closingAction", () => {
  it("sends a positive balance out to a same-currency peer", () => {
    const euro = account("eur", "EUR");

    expect(closingAction(euro, [account("eur-2", "EUR")])).toEqual({
      kind: "transfer",
      direction: "out",
      targetCurrency: "EUR",
      href: "/movimientos?tipo=transfer&desde=eur&hacia=eur-2",
    });
  });

  it("exchanges a positive balance into another currency", () => {
    expect(closingAction(account("eur", "EUR"), [account("cop", "COP")])).toEqual(
      {
        kind: "exchange",
        direction: "out",
        targetCurrency: "COP",
        href: "/movimientos?tipo=exchange&desde=eur&hacia=cop",
      },
    );
  });

  it("covers a negative balance with a same-currency transfer coming in", () => {
    const euro = account("eur", "EUR", { balance: -50 });

    expect(closingAction(euro, [account("eur-2", "EUR")])).toEqual({
      kind: "transfer",
      direction: "in",
      targetCurrency: "EUR",
      href: "/movimientos?tipo=transfer&desde=eur-2&hacia=eur",
    });
  });

  it("covers a negative balance with an exchange coming in", () => {
    const euro = account("eur", "EUR", { balance: -50 });

    expect(closingAction(euro, [account("cop", "COP")])).toEqual({
      kind: "exchange",
      direction: "in",
      targetCurrency: "COP",
      href: "/movimientos?tipo=exchange&desde=cop&hacia=eur",
    });
  });

  it("has no action without another account", () => {
    expect(closingAction(account("eur", "EUR"), [])).toEqual({ kind: "none" });
  });
});

describe("impliedOpening", () => {
  it("keeps the opening when the stated balance matches today", () => {
    expect(impliedOpening(1500, 1500, 500)).toBe(500);
  });

  it("moves the opening by the correction", () => {
    // Opening 500, movements summed +1000 (balance 1500): stating 2000 lifts
    // the opening to 1000.
    expect(impliedOpening(2000, 1500, 500)).toBe(1000);
  });

  it("absorbs a correction downward without moving movements", () => {
    expect(impliedOpening(0, 1500, 500)).toBe(-1000);
  });

  it("is exact at 2 decimals for cent inputs", () => {
    expect(impliedOpening(100.5, 99.99, 500)).toBe(500.51);
  });

  it("stays at zero on an untouched account", () => {
    expect(impliedOpening(0, 0, 0)).toBe(0);
  });
});
