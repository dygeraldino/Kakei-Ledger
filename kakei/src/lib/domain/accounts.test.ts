import { describe, expect, it } from "vitest";

import { impliedOpening } from "./accounts";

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
