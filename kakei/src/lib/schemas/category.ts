import { z } from "zod";

export const categoryKindSchema = z.enum(["income", "expense"]);

export const categoryInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "El nombre de la categoría es obligatorio")
    .max(60, "El nombre no puede superar los 60 caracteres"),
  kind: categoryKindSchema,
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;
