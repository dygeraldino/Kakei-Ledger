"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { FormActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth";
import { accountInputSchema } from "@/lib/schemas/account";
import {
  emptyToNull,
  formString,
  isDatabaseError,
  toFieldErrors,
} from "@/lib/validation";
import { archiveAccount, createAccount } from "@/modules/accounts/data";

function revalidateAccounts() {
  revalidatePath("/");
  revalidatePath("/cuentas");
  revalidatePath("/movimientos");
}

export async function createAccountAction(
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const { supabase } = await requireUser();

  const parsed = accountInputSchema.safeParse({
    name: formString(formData.get("name")),
    kind: formString(formData.get("kind")),
    notes: emptyToNull(formData.get("notes")),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa los datos de la cuenta.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  try {
    await createAccount(supabase, parsed.data);
  } catch (error) {
    console.error("createAccountAction failed", error);
    return {
      status: "error",
      message: "No pudimos crear la cuenta. Inténtalo de nuevo.",
    };
  }

  revalidateAccounts();

  return { status: "success", message: "Cuenta creada." };
}

export async function archiveAccountAction(
  accountId: string,
): Promise<FormActionState> {
  const { supabase } = await requireUser();
  const parsed = z.uuid().safeParse(accountId);

  if (!parsed.success) {
    return { status: "error", message: "La cuenta no es válida." };
  }

  try {
    await archiveAccount(supabase, parsed.data);
  } catch (error) {
    if (isDatabaseError(error, "KA006")) {
      return {
        status: "error",
        message:
          "La cuenta todavía tiene saldo. Transfiere el saldo restante antes de cerrarla.",
      };
    }

    if (isDatabaseError(error, "KA007")) {
      return {
        status: "error",
        message: "La cuenta ya está cerrada. Recarga la página.",
      };
    }

    if (isDatabaseError(error, "P0002")) {
      return {
        status: "error",
        message: "La cuenta ya no existe. Recarga la página.",
      };
    }

    console.error("archiveAccountAction failed", error);
    return {
      status: "error",
      message: "No pudimos cerrar la cuenta. Inténtalo de nuevo.",
    };
  }

  revalidateAccounts();
  return { status: "success", message: "Cuenta cerrada." };
}
