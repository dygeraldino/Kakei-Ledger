import { z } from "zod";

export const accountKindSchema = z.enum(["bank", "cash", "wallet"]);

export const accountInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "El nombre de la cuenta es obligatorio")
    .max(80, "El nombre no puede superar los 80 caracteres"),
  kind: accountKindSchema,
  notes: z
    .string()
    .trim()
    .max(500, "Las notas no pueden superar los 500 caracteres")
    .nullish(),
});

export type AccountInput = z.infer<typeof accountInputSchema>;
