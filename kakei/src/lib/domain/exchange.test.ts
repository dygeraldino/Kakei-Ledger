import { describe, expect, it } from "vitest";

import {
  amountCentsFor,
  counterpartCents,
  formatAmount,
  formatRate,
  parseAmountCents,
  parseRateMicros,
  rateAsNumber,
  rateMicrosFor,
} from "./exchange";

describe("parseAmountCents", () => {
  it("accepts a dot or a comma as the decimal separator", () => {
    expect(parseAmountCents("390000")).toBe(39000000n);
    expect(parseAmountCents("390000.50")).toBe(39000050n);
    expect(parseAmountCents("390000,50")).toBe(39000050n);
    expect(parseAmountCents("0.5")).toBe(50n);
  });

  it("refuses malformed, negative and over-precise amounts", () => {
    expect(parseAmountCents("")).toBeNull();
    expect(parseAmountCents("1.234.567")).toBeNull();
    expect(parseAmountCents("-10")).toBeNull();
    expect(parseAmountCents("abc")).toBeNull();
    expect(parseAmountCents("1.234")).toBeNull();
  });
});

describe("parseRateMicros", () => {
  it("keeps up to six decimals of a rate", () => {
    expect(parseRateMicros("3900")).toBe(3900000000n);
    expect(parseRateMicros("3912.4573")).toBe(3912457300n);
    expect(parseRateMicros("0,0005")).toBe(500n);
  });

  it("refuses more precision than a rate can carry", () => {
    expect(parseRateMicros("1.1234567")).toBeNull();
  });
});

describe("formatting", () => {
  it("formats cents with exactly two decimals", () => {
    expect(formatAmount(39000000n)).toBe("390000.00");
    expect(formatAmount(50n)).toBe("0.50");
  });

  it("drops trailing zeros from a rate", () => {
    expect(formatRate(3900000000n)).toBe("3900");
    expect(formatRate(3912457300n)).toBe("3912.4573");
    expect(formatRate(500n)).toBe("0.0005");
  });

  it("exposes the rate as a number for display only", () => {
    expect(rateAsNumber(3912457300n)).toBe(3912.4573);
  });
});

describe("exchange math", () => {
  it("derives the credited amount from the debited one", () => {
    const amount = parseAmountCents("100")!;
    const rate = parseRateMicros("3900")!;

    expect(formatAmount(counterpartCents(amount, rate))).toBe("390000.00");
  });

  it("derives the debited amount from the credited one", () => {
    const counterpart = parseAmountCents("390000")!;
    const rate = parseRateMicros("3900")!;

    expect(formatAmount(amountCentsFor(counterpart, rate)!)).toBe("100.00");
  });

  it("rounds half up to cents like Postgres numeric", () => {
    const amount = parseAmountCents("10.01")!;
    const rate = parseRateMicros("0.5")!;

    // 10.01 * 0.5 = 5.005 -> 5.01
    expect(formatAmount(counterpartCents(amount, rate))).toBe("5.01");
  });

  it("derives the implied rate from two amounts", () => {
    const amount = parseAmountCents("100")!;
    const counterpart = parseAmountCents("390000")!;

    expect(formatRate(rateMicrosFor(amount, counterpart)!)).toBe("3900");
  });

  it("refuses to divide by an empty amount or a zero rate", () => {
    expect(rateMicrosFor(0n, 390000n)).toBeNull();
    expect(rateMicrosFor(100n, 0n)).toBeNull();
    expect(amountCentsFor(390000n, 0n)).toBeNull();
  });

  it("keeps a long exchange exact to the cent", () => {
    // 1234.56 USD at 3912.4573 = 4.830.163,284288 COP: cents must not drift.
    const amount = parseAmountCents("1234.56")!;
    const rate = parseRateMicros("3912.4573")!;
    const credited = counterpartCents(amount, rate);

    expect(formatAmount(credited)).toBe("4830163.28");
    expect(formatAmount(amountCentsFor(credited, rate)!)).toBe("1234.56");
  });
});
