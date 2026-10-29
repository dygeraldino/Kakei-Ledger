"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { RotateCw } from "lucide-react";

import { refreshAppDataAction } from "@/app/(app)/actions";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";

type RefreshButtonProps = {
  className?: string;
  size?: "icon" | "icon-xs";
  /** Shows the "Actualizar" text next to the icon instead of icon only. */
  labeled?: boolean;
};

const ariaLabel = "Actualizar datos";

/**
 * Asks the server to throw away its rendered data and refresh the page.
 * The spinner shadows the transition and keeps going for a moment after
 * it resolves, so the turnaround is visible even when invalidation is fast.
 * A failed call stops spinning too: the error surfaces on its own and the
 * button has to stay usable for a retry.
 */
export function RefreshButton({
  className,
  size = "icon",
  labeled = false,
}: RefreshButtonProps) {
  const [pending, startTransition] = useTransition();
  const [spinning, setSpinning] = useState(false);
  const spinTimer = useRef<number | null>(null);

  // The spin state lives in the click handler; this cleanup only keeps a
  // stale timer from firing after the button leaves the screen.
  useEffect(() => {
    return () => {
      if (spinTimer.current !== null) window.clearTimeout(spinTimer.current);
    };
  }, []);

  function refresh() {
    setSpinning(true);
    startTransition(async () => {
      try {
        await refreshAppDataAction();
      } finally {
        spinTimer.current = window.setTimeout(
          () => setSpinning(false),
          600,
        );
      }
    });
  }

  const icon = (
    <RotateCw
      aria-hidden="true"
      className={cn(
        "size-4",
        size === "icon-xs" && "size-3",
        spinning && "animate-spin motion-reduce:animate-none",
      )}
    />
  );

  if (labeled) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={className}
        onClick={refresh}
        disabled={pending}
      >
        {icon}
        Actualizar
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size={size}
      className={className}
      onClick={refresh}
      disabled={pending}
      aria-label={ariaLabel}
      title={ariaLabel}
    >
      {icon}
    </Button>
  );
}
