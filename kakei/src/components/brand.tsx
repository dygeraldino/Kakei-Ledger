import Link from "next/link";

import { cn } from "@/lib/utils";

type BrandTone = "light" | "dark";

export function Brand({
  tone = "dark",
  compact = false,
}: {
  tone?: BrandTone;
  compact?: boolean;
}) {
  // `tone="light"` = el brand vive sobre una banda oscura (House Green).
  const onDark = tone === "light";

  return (
    <Link
      href="/"
      className="inline-flex items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
      aria-label="Kakei, ir al resumen"
    >
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-[6px] font-sans text-lg font-semibold",
          // Verde sobre blanco en banda oscura; relleno verde sobre lienzo claro.
          onDark
            ? "bg-sidebar-primary text-primary"
            : "bg-primary text-primary-foreground",
        )}
        aria-hidden="true"
      >
        家
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "text-lg font-semibold tracking-[-0.02em]",
            onDark ? "text-sidebar-primary" : "text-foreground",
          )}
        >
          Kakei
        </span>
        {!compact && (
          <span
            className={cn(
              "mt-1 text-[11px]",
              onDark
                ? "text-sidebar-foreground/85"
                : "text-muted-foreground",
            )}
          >
            Libro de cuentas
          </span>
        )}
      </span>
    </Link>
  );
}
