"use client";

import { useId } from "react";
import { useActionState } from "react";
import { Plus } from "lucide-react";

import { FieldError } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IDLE_FORM_STATE } from "@/lib/action-state";
import { categoryKindLabels } from "@/lib/domain/labels";
import type { CategoryKind } from "@/lib/domain/types";
import { createCategoryAction } from "@/modules/categories/actions";

export function NewCategoryForm({ kind }: { kind: CategoryKind }) {
  const [state, action, pending] = useActionState(
    createCategoryAction,
    IDLE_FORM_STATE,
  );
  const formId = useId();

  return (
    <form action={action} className="mt-3">
      <div className="flex gap-2">
        <input type="hidden" name="kind" value={kind} />
        <div className="min-w-0 flex-1">
          <label htmlFor={`${formId}-name`} className="sr-only">
            Nueva categoría de {categoryKindLabels[kind].toLowerCase()}
          </label>
          <Input
            id={`${formId}-name`}
            name="name"
            required
            maxLength={60}
            placeholder={
              kind === "income" ? "Ej. Salario" : "Ej. Mercado"
            }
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
