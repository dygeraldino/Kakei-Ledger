import { z } from "zod";

import { categoryKinds } from "@/lib/domain/types";

export const categoryKindSchema = z.enum(categoryKinds);

export const categoryNameSchema = z
  .string()
  .trim()
  .min(1, "El nombre de la categoría es obligatorio")
  .max(60, "El nombre no puede superar los 60 caracteres");

export const categoryInputSchema = z.object({
  name: categoryNameSchema,
  kind: categoryKindSchema,
});

/** Renaming only touches the name: a category's kind never changes. */
export const categoryRenameSchema = z.object({
  id: z.uuid("La categoría no es válida"),
  name: categoryNameSchema,
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;
