import { describe, expect, it } from "vitest";

import {
  categoryShare,
  dailyAverage,
  deltaDirection,
  deltaTone,
  formatBucketLabel,
  formatBucketTick,
  formatDelta,
  formatPercentValue,
  formatPointsDelta,
  formatRangeLabel,
  netBalance,
  percentChange,
  rankCategories,
  savingsRate,
  type AnalyticsCategory,
  type AnalyticsTotals,
} from "./metrics";

function totals(overrides: Partial<AnalyticsTotals> = {}): AnalyticsTotals {
  return {
    income: 0,
    expense: 0,
    donation: 0,
    movements: 0,
    ...overrides,
  };
}

function category(
  overrides: Partial<AnalyticsCategory> = {},
): AnalyticsCategory {
  return {
    id: "category-1",
    name: "Comida",
    income: 0,
    expense: 0,
    donation: 0,
    movements: 0,
    previous: totals(),
    ...overrides,
  };
}

describe("percentChange", () => {
  it("returns no change for an empty base and an empty current value", () => {
    expect(percentChange(0, 0)).toEqual({ kind: "none" });
  });

  it("calls growth from an empty base new instead of infinite", () => {
    expect(percentChange(120, 0)).toEqual({ kind: "new" });
  });

  it("reports a fall to zero as exactly minus one hundred", () => {
    expect(percentChange(0, 120)).toEqual({ kind: "percent", value: -100 });
  });

  it("computes ordinary increases and decreases", () => {
    expect(percentChange(120, 100)).toEqual({ kind: "percent", value: 20 });
    expect(percentChange(80, 100)).toEqual({ kind: "percent", value: -20 });
  });

  it("treats a negative base as empty rather than misleading", () => {
    expect(percentChange(10, -50)).toEqual({ kind: "new" });
  });
});

describe("formatters", () => {
  it("formats deltas with explicit signs", () => {
    expect(formatDelta({ kind: "new" })).toBe("Nuevo");
    expect(formatDelta({ kind: "none" })).toBe("—");
    expect(formatDelta({ kind: "percent", value: 20 })).toBe("+20 %");
    expect(formatDelta({ kind: "percent", value: 12.5 })).toBe("+12,5 %");
    expect(formatDelta({ kind: "percent", value: -100 })).toBe("−100 %");
    expect(formatDelta({ kind: "percent", value: 0 })).toBe("0 %");
  });

  it("formats rates and point changes", () => {
    expect(formatPercentValue(24.4)).toBe("24,4 %");
    expect(formatPointsDelta(27, 24)).toBe("+3 pp");
    expect(formatPointsDelta(24, 27)).toBe("−3 pp");
    expect(formatPointsDelta(24, 24)).toBe("0 pp");
  });

  it("formats range labels for the header", () => {
    expect(formatRangeLabel("2026-10-01", "2026-10-23")).toBe(
      "1 – 23 oct 2026",
    );
    expect(formatRangeLabel("2026-09-28", "2026-10-03")).toBe(
      "28 sep – 3 oct 2026",
    );
    expect(formatRangeLabel("2025-12-28", "2026-01-03")).toBe(
      "28 dic 2025 – 3 ene 2026",
    );
    expect(formatRangeLabel("2026-03-31", "2026-03-31")).toBe("31 mar 2026");
  });

  it("formats chart ticks and tooltips by bucket", () => {
    expect(formatBucketTick("2026-03-02", "day")).toBe("2 mar");
    expect(formatBucketTick("2026-03-30", "week")).toBe("30 mar");
    expect(formatBucketTick("2026-03-01", "month")).toBe("mar 26");
    expect(formatBucketLabel("2026-03-02", "day")).toBe("2 mar 2026");
    expect(formatBucketLabel("2026-03-30", "week")).toBe(
      "Semana del 30 mar 2026",
    );
    expect(formatBucketLabel("2026-03-01", "month")).toBe("mar 2026");
  });
});

describe("derived metrics", () => {
  it("computes the net balance with donations as an outflow", () => {
    expect(
      netBalance(totals({ income: 100, expense: 30, donation: 10 })),
    ).toBe(60);
  });

  it("returns a savings rate only when there is income", () => {
    expect(savingsRate(totals({ income: 0 }))).toBeNull();
    expect(
      savingsRate(totals({ income: 100, expense: 50, donation: 25 })),
    ).toBe(25);
    expect(
      savingsRate(totals({ income: 100, expense: 150, donation: 0 })),
    ).toBe(-50);
  });

  it("averages over calendar days, with a safe zero-day guard", () => {
    expect(dailyAverage(300, 30)).toBe(10);
    expect(dailyAverage(300, 0)).toBe(0);
  });

  it("computes a category share of the period total", () => {
    expect(categoryShare(25, 100)).toBe(25);
    expect(categoryShare(25, 0)).toBe(0);
  });
});

describe("delta direction and tone", () => {
  it("reports direction independently of the semantic tone", () => {
    expect(deltaDirection(120, 100)).toBe("up");
    expect(deltaDirection(80, 100)).toBe("down");
    expect(deltaDirection(100, 100)).toBe("flat");
  });

  it("inverts expense deltas but not income deltas", () => {
    expect(deltaTone("gastos", 120, 100)).toBe("expense");
    expect(deltaTone("gastos", 80, 100)).toBe("income");
    expect(deltaTone("ingresos", 120, 100)).toBe("income");
    expect(deltaTone("ingresos", 80, 100)).toBe("expense");
  });

  it("keeps donations in their own tone and equal values neutral", () => {
    expect(deltaTone("donaciones", 120, 100)).toBe("donation");
    expect(deltaTone("donaciones", 80, 100)).toBe("donation");
    expect(deltaTone("gastos", 100, 100)).toBe("neutral");
  });
});

describe("rankCategories", () => {
  it("drops empty categories and sorts by amount then name", () => {
    const ranked = rankCategories(
      [
        category({ id: "a", name: "B", expense: 10 }),
        category({ id: "b", name: "A", expense: 10 }),
        category({ id: "c", name: "Cero", expense: 0 }),
        category({ id: "d", name: "Grande", expense: 100 }),
      ],
      "gastos",
    );

    expect(ranked.rows.map((row) => row.id)).toEqual(["d", "b", "a"]);
    expect(ranked.other).toBeNull();
  });

  it("folds the tail into Otras beyond the limit", () => {
    const categories = Array.from({ length: 14 }, (_, index) =>
      category({
        id: `id-${index}`,
        name: `Categoría ${String(index).padStart(2, "0")}`,
        expense: (14 - index) * 10,
        movements: 1,
        previous: totals({ expense: 5 }),
      }),
    );

    const ranked = rankCategories(categories, "gastos", 12);

    expect(ranked.rows).toHaveLength(12);
    expect(ranked.other).toMatchObject({
      id: null,
      name: "Otras",
      amount: 30,
      previousAmount: 10,
      movements: 2,
    });
  });

  it("uses the selected metric and its comparable amounts", () => {
    const ranked = rankCategories(
      [
        category({
          id: "expense",
          name: "Gasto",
          expense: 90,
          income: 0,
          previous: totals({ expense: 30 }),
        }),
        category({
          id: "income",
          name: "Ingreso",
          income: 100,
          expense: 0,
          previous: totals({ income: 50 }),
        }),
      ],
      "ingresos",
    );

    expect(ranked.rows).toEqual([
      {
        id: "income",
        name: "Ingreso",
        amount: 100,
        previousAmount: 50,
        movements: 0,
      },
    ]);
  });
});
