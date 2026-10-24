import { describe, expect, it } from "vitest";

import { movementsHref } from "./movements-url";

describe("movementsHref", () => {
  it("carries the type and both accounts", () => {
    expect(
      movementsHref({ type: "transfer", from: "a", to: "b" }),
    ).toBe("/movimientos?tipo=transfer&desde=a&hacia=b");
  });

  it("keeps only the parts it has", () => {
    expect(movementsHref({ type: "exchange", from: "a" })).toBe(
      "/movimientos?tipo=exchange&desde=a",
    );
    expect(
      movementsHref({ type: "transfer", from: null, to: "b" }),
    ).toBe("/movimientos?tipo=transfer&hacia=b");
  });

  it("still works without accounts", () => {
    expect(movementsHref({ type: "expense" })).toBe(
      "/movimientos?tipo=expense",
    );
  });
});
