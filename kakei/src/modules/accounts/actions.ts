"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { FormActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth";
import { accountEditSchema, accountInputSchema } from "@/lib/schemas/account";
import {
  emptyToNull,
  formString,
  isDatabaseError,
  normalizeAmount,
  toFieldErrors,
} from "@/lib/validation";
import {
  archiveAccount,
  createAccount,
  updateAccount,
} from "@/modules/accounts/data";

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

  const openingBalance = normalizeAmount(formData.get("openingBalance"));

  const parsed = accountInputSchema.safeParse({
    name: formString(formData.get("name")),
    kind: formString(formData.get("kind")),
    currency: formString(formData.get("currency")) || "COP",
    notes: emptyToNull(formData.get("notes")),
    openingBalance: openingBalance.length > 0 ? openingBalance : null,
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

/**
 * Maps the update_account errors to Spanish copy.
 *   KA009  the stated balance would imply a negative opening balance
 *   KA008  closed accounts keep the balance they had at closing time
 */
function editedAccountError(
  error: unknown,
): FormActionState {
  if (isDatabaseError(error, "KA009")) {
    return {
      status: "error",
      message:
        "No puedes fijar ese saldo: excede lo que ya registraste y el saldo inicial no puede quedar negativo.",
    };
  }

  if (isDatabaseError(error, "KA008")) {
    return {
      status: "error",
      message:
        "Las cuentas cerradas mantienen el saldo con el que quedaron.",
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

  if (isDatabaseError(error, "KA012")) {
    return {
      status: "error",
      message:
        "La moneda de una cuenta se fija al crearla y no se puede cambiar. Crea una cuenta nueva en la otra moneda.",
    };
  }

  if (isDatabaseError(error, "22P02")) {
    return {
      status: "error",
      message: "El saldo no es un número válido.",
      fieldErrors: {
        currentBalance: ["Escribe el saldo como número, sin puntos de miles"],
      },
    };
  }

  if (isDatabaseError(error, "23514")) {
    return {
      status: "error",
      message: "Revisa el nombre y las notas de la cuenta.",
    };
  }

  console.error("updateAccountAction failed", error);
  return {
    status: "error",
    message: "No pudimos actualizar la cuenta. Inténtalo de nuevo.",
  };
}

export async function updateAccountAction(
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const { supabase } = await requireUser();

  const parsed = accountEditSchema.safeParse({
    accountId: formString(formData.get("accountId")),
    name: formString(formData.get("name")),
    notes: emptyToNull(formData.get("notes")),
    currentBalance: normalizeAmount(formData.get("currentBalance")),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa los datos de la cuenta.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  try {
    await updateAccount(supabase, parsed.data);
  } catch (error) {
    return editedAccountError(error);
  }

  revalidateAccounts();

  return { status: "success", message: "Cuenta actualizada." };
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
