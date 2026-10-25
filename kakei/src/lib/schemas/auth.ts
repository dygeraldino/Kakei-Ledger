import { z } from "zod";

export const emailSchema = z.email("Ingresa un correo válido").trim();

export const credentialsSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(6, "La contraseña debe tener al menos 6 caracteres")
    .max(72, "La contraseña no puede superar los 72 caracteres"),
});

export type Credentials = z.infer<typeof credentialsSchema>;
