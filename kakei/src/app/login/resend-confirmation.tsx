"use client";

import { useActionState } from "react";

import { FormAlert } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { IDLE_FORM_STATE } from "@/lib/action-state";
import { resendConfirmationAction } from "@/modules/auth/actions";

/**
 * Second form on purpose: HTML forbids nesting forms, so it lives outside the
 * credentials form and only needs the address that just signed up.
 */
export function ResendConfirmation({ email }: { email: string }) {
  const [state, action, pending] = useActionState(
    resendConfirmationAction,
    IDLE_FORM_STATE,
  );

  return (
    <div className="mt-4 space-y-3 border-t border-border pt-4">
      <form action={action} className="flex items-center justify-between gap-3">
        <input type="hidden" name="email" value={email} />
        <p className="text-xs leading-5 text-muted-foreground">
          ¿No llegó? Revisa la carpeta de spam o pide otro.
        </p>
        <Button
          type="submit"
          variant="outline"
          size="sm"
          disabled={pending}
          className="shrink-0"
        >
          {pending ? "Enviando…" : "Reenviar correo"}
        </Button>
      </form>

      <FormAlert state={state} />
    </div>
  );
}
