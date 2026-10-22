"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type {
  EnsureTagResult,
  FormActionState,
} from "@/lib/action-state";
import { requireUser } from "@/lib/auth";
import { tagInputSchema, tagRenameSchema } from "@/lib/schemas/tag";
import { formString, isDatabaseError, toFieldErrors } from "@/lib/validation";
import {
  archiveTag,
  createTag,
  ensureTag,
  findTagByName,
  reactivateTag,
  renameTag,
} from "@/modules/tags/data";

function revalidateTags() {
  revalidatePath("/");
  revalidatePath("/categorias");
  revalidatePath("/movimientos");
}

export async function createTagAction(
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const { supabase } = await requireUser();

  const parsed = tagInputSchema.safeParse({
    name: formString(formData.get("name")),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa el nombre de la etiqueta.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  try {
    const existing = await findTagByName(supabase, parsed.data.name);

    if (existing && !existing.archivedAt) {
      return duplicateNameError();
    }

    if (existing) {
      await reactivateTag(supabase, existing.id, parsed.data.name);
      revalidateTags();
      return { status: "success", message: "Etiqueta recuperada." };
    }

    await createTag(supabase, parsed.data.name);
  } catch (error) {
    if (isDatabaseError(error, "23505")) {
      return duplicateNameError();
    }

    console.error("createTagAction failed", error);
    return {
      status: "error",
      message: "No pudimos crear la etiqueta. Inténtalo de nuevo.",
    };
  }

  revalidateTags();
  return { status: "success", message: "Etiqueta creada." };
}

/**
 * Creates or restores a tag from the ledger form. Idempotent on purpose: the
 * user may type a name that already exists and should get that tag back.
 */
export async function ensureTagAction(name: string): Promise<EnsureTagResult> {
  const { supabase } = await requireUser();
  const parsed = tagInputSchema.safeParse({ name });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        parsed.error.issues[0]?.message ?? "El nombre de la etiqueta no es válido.",
    };
  }

  try {
    const tag = await ensureTag(supabase, parsed.data.name);
    revalidateTags();
    return { status: "success", tag: { id: tag.id, name: tag.name } };
  } catch (error) {
    if (isDatabaseError(error, "23505")) {
      const existing = await findTagByName(supabase, parsed.data.name);
      if (existing) {
        return {
          status: "success",
          tag: { id: existing.id, name: existing.name },
        };
      }
    }

    console.error("ensureTagAction failed", error);
    return {
      status: "error",
      message: "No pudimos crear la etiqueta. Inténtalo de nuevo.",
    };
  }
}

export async function renameTagAction(
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const { supabase } = await requireUser();

  const parsed = tagRenameSchema.safeParse({
    id: formString(formData.get("id")),
    name: formString(formData.get("name")),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa el nombre de la etiqueta.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  try {
    const existing = await findTagByName(supabase, parsed.data.name);

    if (existing && existing.id !== parsed.data.id) {
      return {
        status: "error",
        message:
          "Ese nombre ya está en uso por otra etiqueta, activa o archivada. Elige otro.",
        fieldErrors: { name: ["Ese nombre ya está en uso"] },
      };
    }

    const updated = await renameTag(supabase, parsed.data.id, parsed.data.name);

    if (!updated) {
      return {
        status: "error",
        message: "La etiqueta ya no existe. Recarga la página.",
      };
    }
  } catch (error) {
    if (isDatabaseError(error, "23505")) {
      return {
        status: "error",
        message: "Ese nombre ya está en uso por otra etiqueta.",
        fieldErrors: { name: ["Ese nombre ya está en uso"] },
      };
    }

    console.error("renameTagAction failed", error);
    return {
      status: "error",
      message: "No pudimos renombrar la etiqueta. Inténtalo de nuevo.",
    };
  }

  revalidateTags();
  return { status: "success", message: "Nombre actualizado." };
}

export async function archiveTagAction(
  tagId: string,
): Promise<FormActionState> {
  const { supabase } = await requireUser();
  const parsed = z.uuid().safeParse(tagId);

  if (!parsed.success) {
    return { status: "error", message: "La etiqueta no es válida." };
  }

  try {
    const archived = await archiveTag(supabase, parsed.data);

    if (!archived) {
      return {
        status: "error",
        message: "La etiqueta ya no está disponible. Recarga la página.",
      };
    }
  } catch (error) {
    console.error("archiveTagAction failed", error);
    return {
      status: "error",
      message: "No pudimos archivar la etiqueta. Inténtalo de nuevo.",
    };
  }

  revalidateTags();
  return { status: "success", message: "Etiqueta archivada." };
}

function duplicateNameError(): FormActionState {
  return {
    status: "error",
    message: "Ya existe una etiqueta con ese nombre.",
    fieldErrors: { name: ["Ya existe una etiqueta con ese nombre"] },
  };
}
