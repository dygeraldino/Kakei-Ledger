const BOGOTA_TIME_ZONE = "America/Bogota";

const isoFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: BOGOTA_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const monthFormatter = new Intl.DateTimeFormat("es-CO", {
  timeZone: BOGOTA_TIME_ZONE,
  month: "long",
  year: "numeric",
});

const dayLongFormatter = new Intl.DateTimeFormat("es-CO", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});

const dayShortFormatter = new Intl.DateTimeFormat("es-CO", {
  timeZone: "UTC",
  day: "2-digit",
  month: "short",
});

const hourFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: BOGOTA_TIME_ZONE,
  hour: "numeric",
  hourCycle: "h23",
});

const monthStampFormatter = new Intl.DateTimeFormat("es-CO", {
  timeZone: BOGOTA_TIME_ZONE,
  month: "short",
});

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Returns today's calendar date in Bogotá as AAAA-MM-DD. */
export function todayInBogota(now: Date = new Date()): string {
  return isoFormatter.format(now);
}

/** First day of the current month in Bogotá as AAAA-MM-01. */
export function currentMonthStart(now: Date = new Date()): string {
  return `${todayInBogota(now).slice(0, 7)}-01`;
}

export function formatMonthYear(date: Date = new Date()): string {
  return capitalize(monthFormatter.format(date));
}

export function formatMonthStamp(date: Date = new Date()): {
  month: string;
  year: string;
} {
  return {
    month: monthStampFormatter.format(date).replace(".", "").toUpperCase(),
    year: new Intl.DateTimeFormat("es-CO", {
      timeZone: BOGOTA_TIME_ZONE,
      year: "numeric",
    }).format(date),
  };
}

export function formatDayLong(isoDate: string): string {
  return capitalize(dayLongFormatter.format(parseIsoDate(isoDate)));
}

export function formatDayShort(isoDate: string): string {
  return dayShortFormatter.format(parseIsoDate(isoDate)).replace(".", "");
}

export function getBogotaHour(now: Date = new Date()): number {
  return Number(hourFormatter.format(now));
}

export function greetingForHour(hour: number): string {
  if (hour < 12) return "Buenos días";
  if (hour < 19) return "Buenas tardes";
  return "Buenas noches";
}

/**
 * Parses a date-only value without letting the server's timezone shift the day.
 * Noon UTC is safely inside every Colombian calendar day.
 */
export function parseIsoDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}
