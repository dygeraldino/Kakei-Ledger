"use client";

import { useId } from "react";
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { CircleQuestionMark } from "lucide-react";

/**
 * The "?" in the bottom-right corner of the per-currency totals band on
 * /cuentas. One total per currency is a rule of the ledger
 * (`balancesByCurrency`), but it only needs explaining once a second currency
 * exists, so the page renders this only when there are several groups. The
 * copy answers the question the icon raises: why there is no combined total.
 */
export function CurrencyNote() {
  // Base UI does not wire the popup's id/role on its own for tooltips, so the
  // trigger's description is declared here (the reference dangles harmlessly
  // while the popup is unmounted).
  const noteId = useId();

  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger
        aria-label="Por qué hay un total por moneda"
        aria-describedby={noteId}
        className="absolute right-3 bottom-3 flex size-6 cursor-help items-center justify-center rounded-full text-sidebar-foreground/80 transition-colors outline-none hover:text-sidebar-primary focus-visible:ring-3 focus-visible:ring-sidebar-ring/50"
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
            Los saldos se agrupan por moneda y cada una muestra su propio
            total. Sumar monedas distintas no daría una cifra con sentido,
            así que no existe un total combinado.
          </TooltipPrimitive.Popup>
        </TooltipPrimitive.Positioner>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
