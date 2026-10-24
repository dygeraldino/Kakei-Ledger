"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { FormActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth";
import { transactionInputSchema } from "@/lib/schemas/transaction";
import {
  emptyToNull,
  formString,
  isDatabaseError,
  normalizeAmount,
  toFieldErrors,
} from "@/lib/validation";
import {
  createTransaction,
  deleteTransaction,
  updateTransaction,
} from "@/modules/transactions/data";

/** The ledger, the dashboard and every balance-dependent list. */
function revalidateTransactions() {
  revalidatePath("/");
  revalidatePath("/movimientos");
  revalidatePath("/cuentas");
  revalidatePath("/categorias");
}

/** The form and the action read the same fields for create and edit. */
function transactionCandidate(formData: FormData) {
  const type = formString(formData.get("type"));

  const base = {
    type,
    amount: normalizeAmount(formData.get("amount")),
    occurredOn: formString(formData.get("occurredOn")),
    note: emptyToNull(formData.get("note")),
    accountId: formString(formData.get("accountId")),
  };

  if (type === "transfer") {
    return {
      ...base,
      counterpartAccountId: formString(formData.get("counterpartAccountId")),
    };
  }

  if (type === "exchange") {
    return {
      ...base,
      counterpartAmount: normalizeAmount(formData.get("counterpartAmount")),
      counterpartAccountId: formString(formData.get("counterpartAccountId")),
    };
  }

  return {
    ...base,
    categoryId: emptyToNull(formData.get("categoryId")),
    tagIds: formData
      .getAll("tagIds")
      .filter(
        (value): value is string =>
          typeof value === "string" && value.length > 0,
      ),
  };
}

/**
 * Postgres is the source of truth for financial rules, so the action only
 * translates its error codes into Spanish copy the form can show.
 */
function transactionErrorState(
  error: unknown,
  fallback: string,
): FormActionState {
  if (isDatabaseError(error, "KA001")) {
    return {
      status: "error",
      message: "La cuenta está cerrada. Elige otra cuenta o recarga la página.",
      fieldErrors: { accountId: ["La cuenta está cerrada"] },
    };
  }

  if (isDatabaseError(error, "KA002")) {
    return {
      status: "error",
      message: "La cuenta de destino está cerrada. Elige otra.",
      fieldErrors: { counterpartAccountId: ["La cuenta está cerrada"] },
    };
  }

  if (isDatabaseError(error, "KA003")) {
    return {
      status: "error",
      message: "La categoría está archivada. Elige otra o recarga la página.",
      fieldErrors: { categoryId: ["La categoría está archivada"] },
    };
  }

  if (isDatabaseError(error, "KA004")) {
    return {
      status: "error",
      message:
        "Una de las etiquetas está archivada. Quítala o recarga la página.",
      fieldErrors: { tagIds: ["Una de las etiquetas está archivada"] },
    };
  }

  if (isDatabaseError(error, "KA005")) {
    return {
      status: "error",
      message: "Las transferencias y cambios de divisas no llevan etiquetas.",
    };
  }

  if (isDatabaseError(error, "KA008")) {
    return {
      status: "error",
      message:
        "Este movimiento pertenece a una cuenta cerrada. Solo puedes cambiar la fecha, la categoría, la nota y las etiquetas.",
    };
  }

  if (isDatabaseError(error, "KA010")) {
    return {
      status: "error",
      message:
        "Las transferencias requieren cuentas con la misma moneda. Para mover entre distintas monedas, usa Cambio de divisas.",
      fieldErrors: {
        counterpartAccountId: [
          "La cuenta de destino debe tener la misma moneda que la de origen",
        ],
      },
    };
  }

  if (isDatabaseError(error, "KA011")) {
    return {
      status: "error",
      message:
        "El cambio de divisas requiere cuentas con monedas distintas. Para cuentas con la misma moneda, usa Transferencia.",
      fieldErrors: {
        counterpartAccountId: [
          "La cuenta de destino debe tener una moneda distinta a la de origen",
        ],
      },
    };
  }

  if (isDatabaseError(error, "P0002")) {
    return {
      status: "error",
      message: "El movimiento ya no existe. Recarga la página.",
    };
  }

  if (isDatabaseError(error, "23514")) {
    return {
      status: "error",
      message:
        "Revisa los datos del movimiento. La categoría o las cuentas no corresponden.",
    };
  }

  if (isDatabaseError(error, "23503")) {
    return {
      status: "error",
      message:
        "La cuenta, la categoría o la etiqueta ya no existe. Recarga la página e inténtalo de nuevo.",
    };
  }

  console.error("transaction action failed", error);
  return { status: "error", message: fallback };
}

export async function createTransactionAction(
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const { supabase } = await requireUser();

  const parsed = transactionInputSchema.safeParse(
    transactionCandidate(formData),
  );

  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa los datos del movimiento.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  try {
    await createTransaction(supabase, parsed.data);
  } catch (error) {
    return transactionErrorState(
      error,
      "No pudimos registrar el movimiento. Inténtalo de nuevo.",
    );
  }

  revalidateTransactions();
  return { status: "success", message: "Movimiento registrado." };
}

export async function updateTransactionAction(
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const { supabase } = await requireUser();
  const id = z.uuid().safeParse(formString(formData.get("id")));

  if (!id.success) {
    return { status: "error", message: "El movimiento no es válido." };
  }

  const parsed = transactionInputSchema.safeParse(
    transactionCandidate(formData),
  );

  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa los datos del movimiento.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  try {
    await updateTransaction(supabase, id.data, parsed.data);
  } catch (error) {
    return transactionErrorState(
      error,
      "No pudimos guardar los cambios. Inténtalo de nuevo.",
    );
  }

  revalidateTransactions();
  return { status: "success", message: "Movimiento actualizado." };
}

export async function deleteTransactionAction(
  transactionId: string,
): Promise<FormActionState> {
  const { supabase } = await requireUser();
  const parsed = z.uuid().safeParse(transactionId);

  if (!parsed.success) {
    return { status: "error", message: "El movimiento no es válido." };
  }

  try {
    await deleteTransaction(supabase, parsed.data);
  } catch (error) {
    if (isDatabaseError(error, "KA008")) {
      return {
        status: "error",
        message:
          "El movimiento usa una cuenta cerrada; no se puede eliminar sin alterar su saldo.",
      };
    }

    return transactionErrorState(
      error,
      "No pudimos eliminar el movimiento. Inténtalo de nuevo.",
    );
  }

  revalidateTransactions();
  return { status: "success", message: "Movimiento eliminado." };
}
