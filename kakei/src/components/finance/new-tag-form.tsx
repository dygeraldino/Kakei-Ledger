"use client";

import { useId } from "react";
import { useActionState } from "react";
import { Plus } from "lucide-react";

import { FieldError } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IDLE_FORM_STATE } from "@/lib/action-state";
import { createTagAction } from "@/modules/tags/actions";

export function NewTagForm() {
  const [state, action, pending] = useActionState(
    createTagAction,
    IDLE_FORM_STATE,
  );
  const formId = useId();

  return (
    <form action={action} className="mt-3">
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor={`${formId}-name`} className="sr-only">
            Nueva etiqueta
          </label>
          <Input
            id={`${formId}-name`}
            name="name"
            required
            maxLength={40}
            placeholder="Ej. Madre"
            className="h-9"
            aria-invalid={Boolean(state.fieldErrors?.name)}
          />
        </div>
        <Button type="submit" variant="outline" disabled={pending}>
          <Plus aria-hidden="true" />
          Añadir
        </Button>
      </div>
      <div aria-live="polite">
        <FieldError message={state.fieldErrors?.name?.[0]} />
        {state.status === "error" && !state.fieldErrors?.name && (
          <p className="mt-1.5 text-xs text-destructive">{state.message}</p>
        )}
        {state.status === "success" && (
          <p className="mt-1.5 text-xs text-income">{state.message}</p>
        )}
      </div>
    </form>
  );
}
