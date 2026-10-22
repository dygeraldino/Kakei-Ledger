"use client";

import { useEffect, useId, useState } from "react";
import { useActionState } from "react";
import { Plus, X } from "lucide-react";

import { FormAlert, FieldError } from "@/components/form-message";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { IDLE_FORM_STATE } from "@/lib/action-state";
import { accountKindLabels } from "@/lib/domain/labels";
import { accountKinds, type AccountKind } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { createAccountAction } from "@/modules/accounts/actions";

function NewAccountForm({ onDone }: { onDone: () => void }) {
  const [state, action, pending] = useActionState(
    createAccountAction,
    IDLE_FORM_STATE,
  );
  const formId = useId();

  useEffect(() => {
    if (state.status === "success") onDone();
  }, [state.status, onDone]);

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-medium text-foreground">Nueva cuenta</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            El saldo empezará en cero y se moverá con cada movimiento.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onDone}
          aria-label="Cerrar formulario"
        >
          <X aria-hidden="true" />
        </Button>
      </div>

      <form action={action} className="mt-5 space-y-5">
        <FormAlert state={state} />

        <div>
          <Label htmlFor={`${formId}-name`}>Nombre</Label>
          <Input
            id={`${formId}-name`}
            name="name"
            autoFocus
            required
            maxLength={80}
            placeholder="Ej. Cuenta de nómina"
            className="mt-1.5 h-10"
            aria-invalid={Boolean(state.fieldErrors?.name)}
            aria-describedby={
              state.fieldErrors?.name ? `${formId}-name-error` : undefined
            }
          />
          <div id={`${formId}-name-error`}>
            <FieldError message={state.fieldErrors?.name?.[0]} />
          </div>
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-foreground">Tipo</legend>
          <div className="mt-1.5 grid gap-2 sm:grid-cols-3">
            {accountKinds.map((kind) => (
              <label
                key={kind}
                className={cn(
                  "flex h-10 cursor-pointer items-center justify-center rounded-md border border-input px-3 text-sm text-muted-foreground transition-colors",
                  "has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:checked]:font-medium has-[:checked]:text-primary",
                  "focus-within:ring-3 focus-within:ring-ring/20",
                )}
              >
                <input
                  type="radio"
                  name="kind"
                  value={kind}
                  defaultChecked={kind === ("bank" satisfies AccountKind)}
                  className="sr-only"
                />
                {accountKindLabels[kind]}
              </label>
            ))}
          </div>
          <FieldError message={state.fieldErrors?.kind?.[0]} />
        </fieldset>

        <div>
          <Label htmlFor={`${formId}-notes`}>
            Notas <span className="font-normal text-muted-foreground">(opcional)</span>
          </Label>
          <Textarea
            id={`${formId}-notes`}
            name="notes"
            maxLength={500}
            rows={2}
            placeholder="Ej. Cuenta donde llega la nómina"
            className="mt-1.5 min-h-20"
            aria-invalid={Boolean(state.fieldErrors?.notes)}
          />
          <FieldError message={state.fieldErrors?.notes?.[0]} />
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Creando…" : "Crear cuenta"}
          </Button>
        </div>
      </form>
    </section>
  );
}

export function AccountsWorkspace({
  description,
  children,
}: {
  description: string;
  children: React.ReactNode;
}) {
  const [isCreating, setIsCreating] = useState(false);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Cuentas"
        description={description}
        action={
          !isCreating ? (
            <Button onClick={() => setIsCreating(true)}>
              <Plus aria-hidden="true" />
              Nueva cuenta
            </Button>
          ) : undefined
        }
      />

      {isCreating && (
        <NewAccountForm onDone={() => setIsCreating(false)} />
      )}

      {children}
    </div>
  );
}
