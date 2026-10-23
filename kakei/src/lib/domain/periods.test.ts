import { describe, expect, it } from "vitest";

import {
  addDays,
  addMonthsClamped,
  bucketForDays,
  daysInclusive,
  isValidIsoDate,
  resolvePeriod,
  startOfIsoWeek,
  type PeriodPreset,
} from "./periods";

const TODAY = "2026-03-31";

function period(
  preset: PeriodPreset,
  input: { from?: string; to?: string } = {},
  today = TODAY,
) {
  const result = resolvePeriod({ preset, ...input }, today);
  if (!result.ok) throw new Error(result.error);
  return result.period;
}

describe("date helpers", () => {
  it("moves across month and year boundaries", () => {
    expect(addDays("2026-03-31", 1)).toBe("2026-04-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
  });

  it("clamps month shifts at the end of shorter months", () => {
    expect(addMonthsClamped("2026-03-31", -1)).toBe("2026-02-28");
    expect(addMonthsClamped("2024-03-31", -1)).toBe("2024-02-29");
    expect(addMonthsClamped("2024-02-29", -12)).toBe("2023-02-28");
  });

  it("starts ISO weeks on Monday", () => {
    expect(startOfIsoWeek("2026-03-31")).toBe("2026-03-30");
    expect(startOfIsoWeek("2026-03-29")).toBe("2026-03-23");
    expect(startOfIsoWeek("2026-03-30")).toBe("2026-03-30");
  });

  it("counts inclusive days", () => {
    expect(daysInclusive("2026-03-01", "2026-03-31")).toBe(31);
    expect(daysInclusive("2026-03-31", "2026-03-31")).toBe(1);
    expect(daysInclusive("2024-02-01", "2024-02-29")).toBe(29);
  });

  it("validates real calendar dates", () => {
    expect(isValidIsoDate("2026-02-28")).toBe(true);
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("2026-02-29")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidIsoDate("31/03/2026")).toBe(false);
  });
});

describe("bucket rule", () => {
  it("switches from daily to weekly to monthly at the documented limits", () => {
    expect(bucketForDays(1)).toBe("day");
    expect(bucketForDays(31)).toBe("day");
    expect(bucketForDays(32)).toBe("week");
    expect(bucketForDays(180)).toBe("week");
    expect(bucketForDays(181)).toBe("month");
  });
});

describe("presets", () => {
  it("today and yesterday compare against the previous day", () => {
    expect(period("hoy")).toMatchObject({
      from: "2026-03-31",
      to: "2026-03-31",
      previousFrom: "2026-03-30",
      previousTo: "2026-03-30",
      days: 1,
      bucket: "day",
    });
    expect(period("ayer")).toMatchObject({
      from: "2026-03-30",
      to: "2026-03-30",
      previousFrom: "2026-03-29",
      previousTo: "2026-03-29",
    });
  });

  it("this week compares the previous week up to the same weekday", () => {
    expect(period("semana")).toMatchObject({
      from: "2026-03-30",
      to: "2026-03-31",
      previousFrom: "2026-03-23",
      previousTo: "2026-03-24",
      days: 2,
      bucket: "day",
    });
  });

  it("last week is the complete ISO week before this one", () => {
    expect(period("semana-pasada")).toMatchObject({
      from: "2026-03-23",
      to: "2026-03-29",
      previousFrom: "2026-03-16",
      previousTo: "2026-03-22",
      days: 7,
    });
  });

  it("a Sunday still belongs to the week that started on Monday", () => {
    expect(period("semana", {}, "2026-03-29")).toMatchObject({
      from: "2026-03-23",
      to: "2026-03-29",
      previousFrom: "2026-03-16",
      previousTo: "2026-03-22",
    });
  });

  it("this month compares the same elapsed slice of the previous month", () => {
    expect(period("mes")).toMatchObject({
      from: "2026-03-01",
      to: "2026-03-31",
      previousFrom: "2026-02-01",
      previousTo: "2026-02-28",
      days: 31,
      bucket: "day",
    });
  });

  it("clamps the comparison on leap years and in March", () => {
    expect(period("mes", {}, "2024-03-31")).toMatchObject({
      previousFrom: "2024-02-01",
      previousTo: "2024-02-29",
    });
  });

  it("last month compares the complete previous calendar month", () => {
    expect(period("mes-pasado")).toMatchObject({
      from: "2026-02-01",
      to: "2026-02-28",
      previousFrom: "2026-01-01",
      previousTo: "2026-01-31",
      days: 28,
    });
  });

  it("this year compares January 1 to the same date last year", () => {
    expect(period("ano")).toMatchObject({
      from: "2026-01-01",
      to: "2026-03-31",
      previousFrom: "2025-01-01",
      previousTo: "2025-03-31",
    });
  });

  it("clamps the yearly comparison on February 29", () => {
    expect(period("ano", {}, "2024-02-29")).toMatchObject({
      previousFrom: "2023-01-01",
      previousTo: "2023-02-28",
    });
  });

  it("last year compares two complete calendar years", () => {
    expect(period("ano-pasado")).toMatchObject({
      from: "2025-01-01",
      to: "2025-12-31",
      previousFrom: "2024-01-01",
      previousTo: "2024-12-31",
      days: 365,
      bucket: "month",
    });
  });

  it("rolling windows compare the immediately previous window", () => {
    expect(period("7d")).toMatchObject({
      from: "2026-03-25",
      to: "2026-03-31",
      previousFrom: "2026-03-18",
      previousTo: "2026-03-24",
      days: 7,
    });
    expect(period("30d")).toMatchObject({
      from: "2026-03-02",
      to: "2026-03-31",
      previousFrom: "2026-01-31",
      previousTo: "2026-03-01",
      days: 30,
    });
    expect(period("90d")).toMatchObject({
      from: "2026-01-01",
      to: "2026-03-31",
      previousFrom: "2025-10-03",
      previousTo: "2025-12-31",
      days: 90,
      bucket: "week",
    });
  });
});

describe("custom range", () => {
  it("accepts a valid range and derives its previous window", () => {
    expect(
      period("custom", { from: "2026-02-01", to: "2026-03-15" }),
    ).toMatchObject({
      from: "2026-02-01",
      to: "2026-03-15",
      previousFrom: "2025-12-20",
      previousTo: "2026-01-31",
      days: 43,
      bucket: "week",
    });
  });

  it("accepts a range of exactly ten years", () => {
    expect(
      period(
        "custom",
        { from: "2016-10-23", to: "2026-10-23" },
        "2026-10-23",
      ),
    ).toMatchObject({ days: 3653, bucket: "month" });
  });

  it("rejects missing, impossible, reversed and future dates", () => {
    expect(resolvePeriod({ preset: "custom" }, TODAY)).toMatchObject({
      ok: false,
      error: "Elige una fecha inicial y una fecha final.",
    });
    expect(
      resolvePeriod(
        { preset: "custom", from: "2026-02-31", to: "2026-03-01" },
        TODAY,
      ),
    ).toMatchObject({ ok: false });
    expect(
      resolvePeriod(
        { preset: "custom", from: "2026-03-10", to: "2026-03-01" },
        TODAY,
      ),
    ).toMatchObject({
      ok: false,
      error: "La fecha inicial no puede ser posterior a la final.",
    });
    expect(
      resolvePeriod(
        { preset: "custom", from: "2026-03-01", to: "2026-04-01" },
        TODAY,
      ),
    ).toMatchObject({
      ok: false,
      error: "La fecha final no puede ser posterior a hoy.",
    });
  });

  it("rejects ranges longer than ten years", () => {
    expect(
      resolvePeriod(
        { preset: "custom", from: "2016-10-22", to: "2026-10-23" },
        "2026-10-23",
      ),
    ).toMatchObject({
      ok: false,
      error: "El rango personalizado no puede superar los 10 años.",
    });
  });
});
