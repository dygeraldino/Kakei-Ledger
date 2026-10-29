"use client";

import { useEffect } from "react";

import type { PeriodPreset } from "@/lib/domain/periods";
import { writeMetricsPeriodCookie } from "@/lib/preferences";

/**
 * Remembers the last period the user chose explicitly so /metricas opens with
 * it later. The page resolves it server-side from the cookie; this component
 * only records the choice, and only when the URL actually named a period
 * (a default period resolved out of a bad URL must not overwrite one).
 */
export function PeriodPersistence({
  explicit,
  preset,
  from,
  to,
}: {
  explicit: boolean;
  preset: PeriodPreset;
  from: string;
  to: string;
}) {
  useEffect(() => {
    if (!explicit) return;

    writeMetricsPeriodCookie(
      preset === "custom"
        ? { p: "custom", desde: from, hasta: to }
        : { p: preset },
    );
  }, [explicit, preset, from, to]);

  return null;
}
