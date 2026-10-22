import { CircleAlert, CircleCheck } from "lucide-react";

import type { FormActionState } from "@/lib/action-state";
import { cn } from "@/lib/utils";

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;

  return (
    <p className="mt-1.5 text-xs leading-5 text-destructive" role="alert">
      {message}
    </p>
  );
}

export function FormAlert({
  state,
  className,
}: {
  state: FormActionState;
  className?: string;
}) {
  if (state.status === "idle" || !state.message) return null;

  const isError = state.status === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-md border px-3 py-2 text-sm",
        isError
          ? "border-destructive/30 bg-destructive/5 text-destructive"
          : "border-income/30 bg-income/5 text-income",
        className,
      )}
    >
      {isError ? (
        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      ) : (
        <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      )}
      <span>{state.message}</span>
    </div>
  );
}
