"use server";

import { redirect } from "next/navigation";

import type { FormActionState } from "@/lib/action-state";
import { credentialsSchema } from "@/lib/schemas/auth";
import { createClient } from "@/lib/supabase/server";
import { formString, toFieldErrors } from "@/lib/validation";

const AUTH_ERROR_MESSAGES: Array<[RegExp, string]> = [
  [
    /invalid login credentials/i,
    "El correo o la contraseña no coinciden. Inténtalo de nuevo.",
  ],
  [
    /email not confirmed/i,
    "Confirma tu correo antes de entrar. Revisa tu bandeja de entrada.",
  ],
  [
    /user already registered/i,
    "Ya existe una cuenta con este correo. Entra con tu contraseña.",
  ],
  [
    /password should be at least/i,
    "La contraseña debe tener al menos 6 caracteres.",
  ],
  [
    /rate limit|too many requests/i,
    "Demasiados intentos seguidos. Espera un momento e inténtalo otra vez.",
  ],
  [
    /signups not allowed|signup is disabled/i,
    "Las cuentas nuevas están desactivadas en este entorno.",
  ],
  [/invalid email/i, "Ingresa un correo válido."],
];

function messageForAuthError(message: string): string {
  const match = AUTH_ERROR_MESSAGES.find(([pattern]) => pattern.test(message));
  return (
    match?.[1] ??
    "No pudimos completar la operación. Revisa los datos e inténtalo de nuevo."
  );
}

export async function authenticateAction(
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const mode = formString(formData.get("mode")) === "signup" ? "signup" : "signin";

  const parsed = credentialsSchema.safeParse({
    email: formString(formData.get("email")),
    password: formString(formData.get("password")),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa los datos del formulario.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  const supabase = await createClient();

  if (mode === "signup") {
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (error) {
      return { status: "error", message: messageForAuthError(error.message) };
    }

    if (!data.session) {
      return {
        status: "success",
        message:
          "Revisa tu correo para confirmar la cuenta. Después podrás entrar.",
      };
    }
  } else {
    const { error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (error) {
      return { status: "error", message: messageForAuthError(error.message) };
    }
  }

  redirect("/");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
