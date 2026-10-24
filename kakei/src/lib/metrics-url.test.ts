import { describe, expect, it } from "vitest";

import { metricsHref } from "./metrics-url";

describe("metricsHref", () => {
  it("carries the dates of a custom range into every link", () => {
    expect(
      metricsHref({
        preset: "custom",
        from: "2026-01-01",
        to: "2026-03-31",
        page: 2,
      }),
    ).toBe("/metricas?p=custom&desde=2026-01-01&hasta=2026-03-31&page=2");
  });

  it("drops the dates for named presets, which define their own range", () => {
    expect(
      metricsHref({ preset: "mes", from: "2026-01-01", to: "2026-03-31" }),
    ).toBe("/metricas?p=mes");
  });

  it("keeps the account, type and drill filters and hides page 1", () => {
    expect(
      metricsHref({
        preset: "90d",
        accountId: "account-1",
        metric: "ingresos",
        category: "none",
        page: 1,
      }),
    ).toBe("/metricas?p=90d&cta=account-1&tipo=ingresos&cat=none");
  });

  it("carries the selected currency into every link", () => {
    expect(
      metricsHref({
        preset: "90d",
        currency: "USD",
        accountId: "account-1",
        metric: "gastos",
        page: 3,
      }),
    ).toBe("/metricas?p=90d&cta=account-1&moneda=USD&tipo=gastos&page=3");
  });

  it("omits the currency when the view uses the default one", () => {
    expect(metricsHref({ preset: "mes", currency: null })).toBe(
      "/metricas?p=mes",
    );
  });

  it("omits empty optional values and a first page", () => {
    expect(metricsHref({ preset: "hoy", accountId: null })).toBe(
      "/metricas?p=hoy",
    );
    expect(
      metricsHref({ preset: "custom", from: "2026-01-01", to: "2026-01-31" }),
    ).toBe("/metricas?p=custom&desde=2026-01-01&hasta=2026-01-31");
  });
});
