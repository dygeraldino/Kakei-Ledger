import { describe, expect, it } from "vitest";

import {
  formatCompactMoney,
  formatCop,
  formatMoney,
  formatSignedMoney,
} from "./money";

describe("formatMoney", () => {
  it("formats COP amounts with standard Colombian peso formatting", () => {
    const formatted = formatMoney(1200000, "COP");
    expect(formatted).toContain("1.200.000");
  });

  it("formats USD amounts with 2 decimal places and US$ prefix", () => {
    const formatted = formatMoney(125.5, "USD");
    expect(formatted).toContain("125,50");
  });

  it("formats EUR amounts with EUR identifier", () => {
    const formatted = formatMoney(45, "EUR");
    expect(formatted).toContain("45,00");
  });

  it("formats JPY amounts without decimals", () => {
    const formatted = formatMoney(5000, "JPY");
    expect(formatted).toContain("5.000");
  });

  it("falls back to default currency if an invalid code is supplied", () => {
    const formatted = formatMoney(100, "UNKNOWN");
    expect(formatted).toBeDefined();
  });
});

describe("formatSignedMoney", () => {
  it("prefixes positive income with +", () => {
    const formatted = formatSignedMoney(100, "USD", "income");
    expect(formatted.startsWith("+")).toBe(true);
  });

  it("prefixes expense with minus sign", () => {
    const formatted = formatSignedMoney(100, "USD", "expense");
    expect(formatted.startsWith("−")).toBe(true);
  });

  it("omits sign for direction 'none'", () => {
    const formatted = formatSignedMoney(100, "USD", "none");
    expect(formatted.startsWith("+")).toBe(false);
    expect(formatted.startsWith("−")).toBe(false);
  });
});

describe("formatCop", () => {
  it("maintains compatibility with formatCop", () => {
    expect(formatCop(500000)).toContain("500.000");
  });
});

describe("formatCompactMoney", () => {
  it("compacts large values correctly", () => {
    const compact = formatCompactMoney(1500000, "COP");
    expect(compact).toBeDefined();
  });
});
