"use client";

import { useId, useState } from "react";
import { useActionState } from "react";
import { Eye, EyeOff } from "lucide-react";

import { FormAlert, FieldError } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { IDLE_FORM_STATE } from "@/lib/action-state";
import { authenticateAction } from "@/modules/auth/actions";
import type { AuthFormState } from "@/modules/auth/state";

import { ResendConfirmation } from "./resend-confirmation";

type AuthMode = "signin" | "signup";

export function AuthForm({ mode }: { mode: AuthMode }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    authenticateAction,
    IDLE_FORM_STATE,
  );
  const [showPassword, setShowPassword] = useState(false);
  const formId = useId();
  const isSignUp = mode === "signup";
  const canResend = state.status === "success" && Boolean(state.resendEmail);

  return (
    <>
      <form action={action} className="mt-6 space-y-4">
        <input type="hidden" name="mode" value={mode} />
        <FormAlert state={state} />

        <div>
          <Label htmlFor={`${formId}-email`}>Correo</Label>
          <Input
            id={`${formId}-email`}
            name="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            placeholder="tu@correo.com"
            className="mt-1.5 h-11"
            aria-invalid={Boolean(state.fieldErrors?.email)}
          />
          <FieldError message={state.fieldErrors?.email?.[0]} />
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <Label htmlFor={`${formId}-password`}>Contraseña</Label>
            {isSignUp ? (
              <span className="text-[11px] text-muted-foreground">
                Mínimo 6 caracteres
              </span>
            ) : null}
          </div>
          <div className="relative mt-1.5">
            <Input
              id={`${formId}-password`}
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={isSignUp ? "new-password" : "current-password"}
              required
              minLength={6}
              placeholder="••••••••"
              className="h-11 pr-11"
              aria-invalid={Boolean(state.fieldErrors?.password)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              aria-label={
                showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
              }
            >
              {showPassword ? (
                <EyeOff className="size-4" aria-hidden="true" />
              ) : (
                <Eye className="size-4" aria-hidden="true" />
              )}
            </button>
          </div>
          <FieldError message={state.fieldErrors?.password?.[0]} />
        </div>

        <Button type="submit" disabled={pending} className="h-11 w-full">
          {pending
            ? "Un momento…"
            : isSignUp
              ? "Crear cuenta"
              : "Entrar a Kakei"}
        </Button>

        <p className="text-center text-xs leading-5 text-muted-foreground">
          {isSignUp
            ? "Al crear una cuenta aceptas que tus datos se guarden en esta instancia de Kakei."
            : "Tus datos solo son visibles para tu usuario."}
        </p>
      </form>

      {canResend ? (
        <ResendConfirmation email={state.resendEmail ?? ""} />
      ) : null}
    </>
  );
}
