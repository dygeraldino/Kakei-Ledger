import type { z } from "zod";

import type { FieldErrors } from "@/lib/action-state";

/** Groups Zod issues by their first path segment, ready for the form UI. */
export function toFieldErrors(error: z.ZodError): FieldErrors {
  const fieldErrors: FieldErrors = {};

  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    const messages = fieldErrors[field] ?? [];
    messages.push(issue.message);
    fieldErrors[field] = messages;
  }

  return fieldErrors;
}

/** FormData gives every missing field as null; the schemas want a string. */
export function formString(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value : "";
}

/** Optional text fields become null instead of an empty string. */
export function emptyToNull(value: FormDataEntryValue | null): string | null {
  const text = formString(value).trim();
  return text.length > 0 ? text : null;
}

/** Colombian users may type a comma as the decimal separator. */
export function normalizeAmount(value: FormDataEntryValue | null): string {
  return formString(value).trim().replace(",", ".");
}

/**
 * Escapes LIKE wildcards so a user-entered name is matched literally when the
 * app checks case-insensitive uniqueness before hitting the database.
 */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function isDatabaseError(
  error: unknown,
  code?: string,
): error is { code?: string; message?: string } {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as { code?: string };
  return code ? candidate.code === code : typeof candidate.code === "string";
}
