import { describe, expect, it } from "vitest";

import {
  clampDateToToday,
  parseStoredMetricsPeriod,
} from "@/lib/preferences";

describe("clampDateToToday", () => {
  it("keeps a date from today or the past", () => {
    expect(clampDateToToday("2026-10-25", "2026-10-28")).toBe("2026-10-25");
    expect(clampDateToToday("2026-10-28", "2026-10-28")).toBe("2026-10-28");
  });

  it("drops a future date down to today", () => {
    expect(clampDateToToday("2026-10-29", "2026-10-28")).toBe("2026-10-28");
  });

  it("falls back to today when nothing is stored", () => {
    expect(clampDateToToday(null, "2026-10-28")).toBe("2026-10-28");
    expect(clampDateToToday(undefined, "2026-10-28")).toBe("2026-10-28");
    expect(clampDateToToday("", "2026-10-28")).toBe("2026-10-28");
  });
});

describe("parseStoredMetricsPeriod", () => {
  it("keeps a known preset and drops its dates", () => {
    expect(parseStoredMetricsPeriod('{"p":"90d"}')).toEqual({ p: "90d" });
    expect(
      parseStoredMetricsPeriod('{"p":"mes","desde":"2026-01-01"}'),
    ).toEqual({ p: "mes" });
  });

  it("keeps a custom range with both valid ordered dates", () => {
    expect(
      parseStoredMetricsPeriod(
        '{"p":"custom","desde":"2026-01-01","hasta":"2026-01-31"}',
      ),
    ).toEqual({ p: "custom", desde: "2026-01-01", hasta: "2026-01-31" });
  });

  it("rejects malformed data", () => {
    expect(parseStoredMetricsPeriod(null)).toBeNull();
    expect(parseStoredMetricsPeriod(undefined)).toBeNull();
    expect(parseStoredMetricsPeriod("")).toBeNull();
    expect(parseStoredMetricsPeriod("not json")).toBeNull();
    expect(parseStoredMetricsPeriod('{"p":42}')).toBeNull();
    expect(parseStoredMetricsPeriod('{"p":"siglo"}')).toBeNull();
    expect(parseStoredMetricsPeriod("42")).toBeNull();
    expect(parseStoredMetricsPeriod("[]")).toBeNull();
    expect(parseStoredMetricsPeriod("null")).toBeNull();
  });

  it("rejects a custom range without both ordered valid dates", () => {
    expect(
      parseStoredMetricsPeriod('{"p":"custom"}'),
    ).toBeNull();
    expect(parseStoredMetricsPeriod('{"p":"custom","desde":"2026-01-01"}'))
      .toBeNull();
    expect(
      parseStoredMetricsPeriod(
        '{"p":"custom","desde":"2026-01-01","hasta":"01/01/2026"}',
      ),
    ).toBeNull();
    expect(
      parseStoredMetricsPeriod(
        '{"p":"custom","desde":"2026-02-31","hasta":"2026-03-01"}',
      ),
    ).toBeNull();
    expect(
      parseStoredMetricsPeriod(
        '{"p":"custom","desde":"2026-02-20","hasta":"2026-02-01"}',
      ),
    ).toBeNull();
  });
});
