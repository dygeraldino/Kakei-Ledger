"use client";

import { useId, type ReactNode } from "react";
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { CircleQuestionMark } from "lucide-react";

import { cn } from "@/lib/utils";

type CurrencyNoteVariant = "onDark" | "onLight";

/**
 * A small "?" that explains, on hover or keyboard focus, why a surface shows
 * one total per currency. `onDark` sits in the bottom-right corner of the dark
 * summary band on /cuentas; `onLight` sits inline on a light card.
 */
export function CurrencyNote({
  label,
  children,
  variant = "onDark",
}: {
  label: string;
  children: ReactNode;
  variant?: CurrencyNoteVariant;
}) {
  // Base UI does not wire the popup's id/role on its own for tooltips, so the
  // trigger's description is declared here (the reference dangles harmlessly
  // while the popup is unmounted).
  const noteId = useId();

  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger
        aria-label={label}
        aria-describedby={noteId}
        className={cn(
          "flex size-6 cursor-help items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-3",
          variant === "onDark"
            ? "absolute right-3 bottom-3 text-sidebar-foreground/80 hover:text-sidebar-primary focus-visible:ring-sidebar-ring/50"
            : "text-muted-foreground hover:text-foreground focus-visible:ring-ring/50",
        )}
      >
        <CircleQuestionMark aria-hidden="true" className="size-4" />
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Positioner
          side="bottom"
          align="end"
          sideOffset={6}
          className="z-50"
        >
          <TooltipPrimitive.Popup
            id={noteId}
            role="tooltip"
            className="max-w-[15rem] origin-(--transform-origin) rounded-lg bg-popover px-3 py-2 text-xs leading-5 text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-[side=top]:slide-in-from-bottom-2 data-[side=bottom]:slide-in-from-top-2"
          >
            {children}
          </TooltipPrimitive.Popup>
        </TooltipPrimitive.Positioner>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
