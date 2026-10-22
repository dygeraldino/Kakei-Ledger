"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { FormActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth";
import { categoryKindLabels } from "@/lib/domain/labels";
import {
  categoryInputSchema,
  categoryRenameSchema,
} from "@/lib/schemas/category";
import { formString, isDatabaseError, toFieldErrors } from "@/lib/validation";
import {
  archiveCategory,
  createCategory,
  findCategoryByName,
  reactivateCategory,
  renameCategory,
} from "@/modules/categories/data";

function revalidateCategories() {
  revalidatePath("/");
  revalidatePath("/categorias");
  revalidatePath("/movimientos");
}

export async function createCategoryAction(
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const { supabase } = await requireUser();

  const parsed = categoryInputSchema.safeParse({
    name: formString(formData.get("name")),
    kind: formString(formData.get("kind")),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa el nombre de la categoría.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  try {
    const existing = await findCategoryByName(supabase, parsed.data.name);

    if (existing && !existing.archivedAt) {
      return duplicateNameError();
    }

    if (existing) {
      if (existing.kind !== parsed.data.kind) {
        return {
          status: "error",
          message: `Ese nombre pertenece a una categoría archivada de ${categoryKindLabels[existing.kind].toLowerCase()}. Elige otro nombre.`,
          fieldErrors: {
            name: ["El nombre está usado por una categoría del otro lado del libro"],
          },
        };
      }

      await reactivateCategory(supabase, existing.id, parsed.data);
      revalidateCategories();
      return { status: "success", message: "Categoría recuperada." };
    }

    await createCategory(supabase, parsed.data);
  } catch (error) {
    if (isDatabaseError(error, "23505")) {
      return duplicateNameError();
    }

    console.error("createCategoryAction failed", error);
    return {
      status: "error",
      message: "No pudimos crear la categoría. Inténtalo de nuevo.",
    };
  }

  revalidateCategories();
  return { status: "success", message: "Categoría creada." };
}

export async function renameCategoryAction(
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const { supabase } = await requireUser();

  const parsed = categoryRenameSchema.safeParse({
    id: formString(formData.get("id")),
    name: formString(formData.get("name")),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa el nombre de la categoría.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  try {
    const existing = await findCategoryByName(supabase, parsed.data.name);

    if (existing && existing.id !== parsed.data.id) {
      return {
        status: "error",
        message:
          "Ese nombre ya está en uso por otra categoría, activa o archivada. Elige otro.",
        fieldErrors: { name: ["Ese nombre ya está en uso"] },
      };
    }

    const updated = await renameCategory(
      supabase,
      parsed.data.id,
      parsed.data.name,
    );

    if (!updated) {
      return {
        status: "error",
        message: "La categoría ya no existe. Recarga la página.",
      };
    }
  } catch (error) {
    if (isDatabaseError(error, "23505")) {
      return {
        status: "error",
        message: "Ese nombre ya está en uso por otra categoría.",
        fieldErrors: { name: ["Ese nombre ya está en uso"] },
      };
    }

    console.error("renameCategoryAction failed", error);
    return {
      status: "error",
      message: "No pudimos renombrar la categoría. Inténtalo de nuevo.",
    };
  }

  revalidateCategories();
  return { status: "success", message: "Nombre actualizado." };
}

export async function archiveCategoryAction(
  categoryId: string,
): Promise<FormActionState> {
  const { supabase } = await requireUser();
  const parsed = z.uuid().safeParse(categoryId);

  if (!parsed.success) {
    return { status: "error", message: "La categoría no es válida." };
  }

  try {
    const archived = await archiveCategory(supabase, parsed.data);

    if (!archived) {
      return {
        status: "error",
        message: "La categoría ya no está disponible. Recarga la página.",
      };
    }
  } catch (error) {
    console.error("archiveCategoryAction failed", error);
    return {
      status: "error",
      message: "No pudimos archivar la categoría. Inténtalo de nuevo.",
    };
  }

  revalidateCategories();
  return { status: "success", message: "Categoría archivada." };
}

function duplicateNameError(): FormActionState {
  return {
    status: "error",
    message: "Ya existe una categoría con ese nombre.",
    fieldErrors: { name: ["Ya existe una categoría con ese nombre"] },
  };
}
