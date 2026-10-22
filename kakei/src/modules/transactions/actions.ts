"use server";

import { revalidatePath } from "next/cache";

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
import { createTransaction } from "@/modules/transactions/data";

export async function createTransactionAction(
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const { supabase } = await requireUser();
  const type = formString(formData.get("type"));

  const base = {
    type,
    amount: normalizeAmount(formData.get("amount")),
    occurredOn: formString(formData.get("occurredOn")),
    note: emptyToNull(formData.get("note")),
    accountId: formString(formData.get("accountId")),
  };

  const candidate =
    type === "transfer"
      ? {
          ...base,
          counterpartAccountId: formString(formData.get("counterpartAccountId")),
        }
      : {
          ...base,
          categoryId: emptyToNull(formData.get("categoryId")),
          tagIds: formData
            .getAll("tagIds")
            .filter(
              (value): value is string =>
                typeof value === "string" && value.length > 0,
            ),
        };

  const parsed = transactionInputSchema.safeParse(candidate);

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
    if (isDatabaseError(error, "KA001")) {
      return {
        status: "error",
        message:
          "La cuenta está cerrada. Elige otra cuenta o recarga la página.",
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
        message:
          "La categoría está archivada. Elige otra o recarga la página.",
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
        message: "Las transferencias no llevan etiquetas.",
      };
    }

    if (isDatabaseError(error, "23514")) {
      return {
        status: "error",
        message:
          "La categoría no corresponde al tipo de movimiento. Elige otra.",
        fieldErrors: {
          categoryId: ["Elige una categoría compatible con el movimiento"],
        },
      };
    }

    if (isDatabaseError(error, "23503")) {
      return {
        status: "error",
        message:
          "La cuenta, la categoría o la etiqueta ya no existe. Recarga la página e inténtalo de nuevo.",
      };
    }

    console.error("createTransactionAction failed", error);
    return {
      status: "error",
      message: "No pudimos registrar el movimiento. Inténtalo de nuevo.",
    };
  }

  revalidatePath("/");
  revalidatePath("/movimientos");
  revalidatePath("/cuentas");
  revalidatePath("/categorias");

  return { status: "success", message: "Movimiento registrado." };
}
