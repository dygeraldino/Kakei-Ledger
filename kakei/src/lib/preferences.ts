import {
  isValidIsoDate,
  periodPresets,
  type PeriodPreset,
} from "@/lib/domain/periods";

/**
 * User preferences that outlive a render: the last date a movement was
 * registered on, and the last /metricas period that was chosen explicitly.
 * Both are per-browser (localStorage and a cookie); the server never trusts
 * what it reads back and sanitizes everything before using it.
 */

const LAST_MOVEMENT_DATE_STORAGE_KEY = "kakei:last-movement-date";

export const METRICS_PERIOD_COOKIE_NAME = "kakei-metricas-periodo";

/** One year: long enough to forget it exists, short enough to expire itself. */
const METRICS_PERIOD_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export function readLastMovementDate(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(LAST_MOVEMENT_DATE_STORAGE_KEY);
  } catch {
    // Private browsing or a blocked storage rejects requests.
    return null;
  }
}

export function storeLastMovementDate(isoDate: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LAST_MOVEMENT_DATE_STORAGE_KEY, isoDate);
  } catch {
    // Ignored on purpose: losing the convenience does not break the form.
  }
}

/** The date the form starts from: the last one used, never a future one. */
export function clampDateToToday(
  isoDate: string | null | undefined,
  today: string,
): string {
  return isoDate && isoDate <= today ? isoDate : today;
}

export type StoredMetricsPeriod = {
  p: PeriodPreset;
  /** Only for a "custom" preset; both dates inclusive. */
  desde?: string;
  hasta?: string;
};

export function writeMetricsPeriodCookie(period: StoredMetricsPeriod): void {
  if (typeof document === "undefined") return;
  document.cookie = `${METRICS_PERIOD_COOKIE_NAME}=${encodeURIComponent(
    JSON.stringify(period),
  )}; Path=/; SameSite=Lax; Max-Age=${METRICS_PERIOD_COOKIE_MAX_AGE_SECONDS}`;
}

const isPeriodPreset = (value: string): value is PeriodPreset =>
  (periodPresets as readonly string[]).includes(value);

/**
 * Whatever arrives in the cookie is untrusted input, like the URL: an unknown
 * preset, a missing or inverted custom range, or malformed JSON all fall back
 * to the page's own default instead of breaking /metricas.
 */
export function parseStoredMetricsPeriod(
  raw: string | null | undefined,
): StoredMetricsPeriod | null {
  if (!raw) return null;

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }

  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const { p, desde, hasta } = value as Record<string, unknown>;
  if (typeof p !== "string" || !isPeriodPreset(p)) return null;

  if (p !== "custom") {
    return { p };
  }

  if (
    typeof desde !== "string" ||
    typeof hasta !== "string" ||
    !isValidIsoDate(desde) ||
    !isValidIsoDate(hasta) ||
    desde > hasta
  ) {
    return null;
  }

  return { p, desde, hasta };
}
