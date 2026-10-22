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
  const onIndigo = tone === "light";

  return (
    <Link
      href="/"
      className="inline-flex items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
      aria-label="Kakei, ir al resumen"
    >
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-[3px] font-sans text-lg font-semibold",
          onIndigo
            ? "bg-stamp text-paper"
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
            onIndigo ? "text-sidebar-primary" : "text-foreground",
          )}
        >
          Kakei
        </span>
        {!compact && (
          <span
            className={cn(
              "mt-1 text-[11px]",
              onIndigo
                ? "text-sidebar-foreground/60"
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
