import { z } from "zod";

export const tagNameSchema = z
  .string()
  .trim()
  .min(1, "El nombre de la etiqueta es obligatorio")
  .max(40, "El nombre no puede superar los 40 caracteres");

export const tagInputSchema = z.object({
  name: tagNameSchema,
});

export const tagRenameSchema = z.object({
  id: z.uuid("La etiqueta no es válida"),
  name: tagNameSchema,
});

export type TagInput = z.infer<typeof tagInputSchema>;
