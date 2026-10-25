/**
 * Helpers for the email-confirmation link. Pure on purpose: no clock, no
 * database, no React, so the redirect rules can be unit tested.
 */

/**
 * OTP types the confirmation route accepts. `email` is what the dashboard
 * template sends; `signup` is the legacy alias. Invite and recovery links need
 * their own destination page, so they are rejected here until that exists.
 */
const CONFIRM_OTP_TYPES = new Set(["email", "signup"]);

export type ConfirmOtpType = "email" | "signup";

export function isConfirmOtpType(value: string | null): value is ConfirmOtpType {
  return value !== null && CONFIRM_OTP_TYPES.has(value);
}

/**
 * Keeps the `next` query parameter on this site. Anything that is not an
 * absolute path ("//host" and "/\host" are treated as protocol-relative by
 * browsers) falls back to the dashboard.
 */
export function safeNextPath(value: string | null): string {
  if (!value) return "/";

  const next = value.trim();

  if (!next.startsWith("/")) return "/";
  if (next.startsWith("//") || next.startsWith("/\\")) return "/";
  if (/[\r\n\t]/.test(next)) return "/";

  return next;
}
