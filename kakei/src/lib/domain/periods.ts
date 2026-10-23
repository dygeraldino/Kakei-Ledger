/**
 * Calendar periods for /metricas.
 *
 * Everything here is pure and date-only. `occurred_on` is a DATE, so a period
 * is an inclusive range of calendar days; the only timezone-dependent value is
 * "today", which the page resolves with todayInBogota() and passes in.
 *
 * Comparisons follow one rule: the previous window has the same shape as the
 * current one. To-date presets compare the same elapsed slice (1–N of this
 * month against 1–N of the previous month, clamped at the end of shorter
 * months); rolling windows compare the immediately preceding window of equal
 * length; complete-calendar presets compare the full previous calendar period.
 */

const DAY_MS = 86_400_000;

export const periodPresets = [
  "hoy",
  "ayer",
  "semana",
  "semana-pasada",
  "mes",
  "mes-pasado",
  "ano",
  "ano-pasado",
  "7d",
  "30d",
  "90d",
  "custom",
] as const;

export type PeriodPreset = (typeof periodPresets)[number];

export type Bucket = "day" | "week" | "month";

export type PeriodRange = {
  preset: PeriodPreset;
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  days: number;
  bucket: Bucket;
};

export type PeriodResolution =
  | { ok: true; period: PeriodRange }
  | { ok: false; error: string };

export const periodPresetLabels: Record<PeriodPreset, string> = {
  hoy: "Hoy",
  ayer: "Ayer",
  semana: "Esta semana",
  "semana-pasada": "Sem. anterior",
  mes: "Este mes",
  "mes-pasado": "Mes anterior",
  ano: "Este año",
  "ano-pasado": "Año anterior",
  "7d": "7 días",
  "30d": "30 días",
  "90d": "90 días",
  custom: "Personalizado",
};

/** Presets offered as links; custom is submitted by the date form. */
export const selectablePeriodPresets = periodPresets.filter(
  (preset) => preset !== "custom",
);

/** Longest custom range: the same calendar day ten years ago through today. */
export const MAX_CUSTOM_MONTHS = 120;

function parseDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return toIsoDate(parseDate(value)) === value;
}

export function addDays(isoDate: string, days: number): string {
  const date = parseDate(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return toIsoDate(date);
}

/** Adds months, clamping the day at the end of the target month (31 → 28/29). */
export function addMonthsClamped(isoDate: string, months: number): string {
  const date = parseDate(isoDate);
  const firstOfTarget = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1),
  );
  const lastDayOfTarget = new Date(
    Date.UTC(
      firstOfTarget.getUTCFullYear(),
      firstOfTarget.getUTCMonth() + 1,
      0,
    ),
  ).getUTCDate();

  return toIsoDate(
    new Date(
      Date.UTC(
        firstOfTarget.getUTCFullYear(),
        firstOfTarget.getUTCMonth(),
        Math.min(date.getUTCDate(), lastDayOfTarget),
      ),
    ),
  );
}

export function startOfMonth(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

export function endOfMonth(isoDate: string): string {
  const date = parseDate(isoDate);
  return toIsoDate(
    new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)),
  );
}

/** ISO weeks start on Monday, matching Postgres date_trunc('week'). */
export function startOfIsoWeek(isoDate: string): string {
  const dayOfWeek = parseDate(isoDate).getUTCDay();
  return addDays(isoDate, -((dayOfWeek + 6) % 7));
}

export function daysInclusive(from: string, to: string): number {
  return (
    Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / DAY_MS) +
    1
  );
}

/**
 * One rule for every preset: up to 31 days is daily, up to 180 is weekly,
 * longer ranges are monthly. Postgres generates the zero-filled buckets.
 */
export function bucketForDays(days: number): Bucket {
  if (days <= 31) return "day";
  if (days <= 180) return "week";
  return "month";
}

function resolve(
  preset: PeriodPreset,
  from: string,
  to: string,
  previousFrom: string,
  previousTo: string,
): PeriodResolution {
  const days = daysInclusive(from, to);

  return {
    ok: true,
    period: {
      preset,
      from,
      to,
      previousFrom,
      previousTo,
      days,
      bucket: bucketForDays(days),
    },
  };
}

export function resolvePeriod(
  input: { preset: PeriodPreset; from?: string; to?: string },
  today: string,
): PeriodResolution {
  switch (input.preset) {
    case "hoy": {
      const yesterday = addDays(today, -1);
      return resolve("hoy", today, today, yesterday, yesterday);
    }

    case "ayer": {
      const day = addDays(today, -1);
      const before = addDays(day, -1);
      return resolve("ayer", day, day, before, before);
    }

    case "semana": {
      const start = startOfIsoWeek(today);
      return resolve(
        "semana",
        start,
        today,
        addDays(start, -7),
        addDays(today, -7),
      );
    }

    case "semana-pasada": {
      const start = addDays(startOfIsoWeek(today), -7);
      const end = addDays(start, 6);
      return resolve(
        "semana-pasada",
        start,
        end,
        addDays(start, -7),
        addDays(end, -7),
      );
    }

    case "mes":
      return resolve(
        "mes",
        startOfMonth(today),
        today,
        addMonthsClamped(startOfMonth(today), -1),
        addMonthsClamped(today, -1),
      );

    case "mes-pasado": {
      const start = addMonthsClamped(startOfMonth(today), -1);
      const end = endOfMonth(start);
      const previousStart = addMonthsClamped(start, -1);
      return resolve(
        "mes-pasado",
        start,
        end,
        previousStart,
        endOfMonth(previousStart),
      );
    }

    case "ano": {
      const year = Number(today.slice(0, 4));
      return resolve(
        "ano",
        `${year}-01-01`,
        today,
        `${year - 1}-01-01`,
        addMonthsClamped(today, -12),
      );
    }

    case "ano-pasado": {
      const year = Number(today.slice(0, 4)) - 1;
      return resolve(
        "ano-pasado",
        `${year}-01-01`,
        `${year}-12-31`,
        `${year - 1}-01-01`,
        `${year - 1}-12-31`,
      );
    }

    case "7d":
    case "30d":
    case "90d": {
      const length = input.preset === "7d" ? 7 : input.preset === "30d" ? 30 : 90;
      const from = addDays(today, -(length - 1));
      const previousTo = addDays(from, -1);
      return resolve(
        input.preset,
        from,
        today,
        addDays(previousTo, -(length - 1)),
        previousTo,
      );
    }

    case "custom": {
      const from = input.from;
      const to = input.to;

      if (!from || !to) {
        return {
          ok: false,
          error: "Elige una fecha inicial y una fecha final.",
        };
      }

      if (!isValidIsoDate(from) || !isValidIsoDate(to)) {
        return {
          ok: false,
          error: "Las fechas deben ser días reales con formato AAAA-MM-DD.",
        };
      }

      if (from > to) {
        return {
          ok: false,
          error: "La fecha inicial no puede ser posterior a la final.",
        };
      }

      if (to > today) {
        return {
          ok: false,
          error: "La fecha final no puede ser posterior a hoy.",
        };
      }

      if (from < addMonthsClamped(today, -MAX_CUSTOM_MONTHS)) {
        return {
          ok: false,
          error: "El rango personalizado no puede superar los 10 años.",
        };
      }

      const days = daysInclusive(from, to);
      const previousTo = addDays(from, -1);
      return resolve(
        "custom",
        from,
        to,
        addDays(previousTo, -(days - 1)),
        previousTo,
      );
    }
  }
}
