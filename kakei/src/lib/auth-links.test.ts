import { describe, expect, it } from "vitest";

import { isConfirmOtpType, safeNextPath } from "./auth-links";

describe("safeNextPath", () => {
  it("keeps internal paths with their query string", () => {
    expect(safeNextPath("/movimientos?mes=2026-10")).toBe(
      "/movimientos?mes=2026-10",
    );
  });

  it("falls back to the dashboard when there is no next", () => {
    expect(safeNextPath(null)).toBe("/");
    expect(safeNextPath("")).toBe("/");
    expect(safeNextPath("   ")).toBe("/");
  });

  it("rejects absolute URLs so the link cannot be an open redirect", () => {
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("http://evil.example/login")).toBe("/");
    expect(safeNextPath("javascript:alert(1)")).toBe("/");
  });

  it("rejects protocol-relative and backslash variants", () => {
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("/\\evil.example")).toBe("/");
    expect(safeNextPath("/movimientos\r\nSet-Cookie: x=1")).toBe("/");
  });
});

describe("isConfirmOtpType", () => {
  it("accepts the signup confirmation types", () => {
    expect(isConfirmOtpType("email")).toBe(true);
    expect(isConfirmOtpType("signup")).toBe(true);
  });

  it("rejects missing or unsupported types", () => {
    expect(isConfirmOtpType(null)).toBe(false);
    expect(isConfirmOtpType("magiclink")).toBe(false);
  });
});
