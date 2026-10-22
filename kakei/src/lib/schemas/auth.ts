import { z } from "zod";

export const credentialsSchema = z.object({
  email: z.email("Ingresa un correo válido").trim(),
  password: z
    .string()
    .min(6, "La contraseña debe tener al menos 6 caracteres")
    .max(72, "La contraseña no puede superar los 72 caracteres"),
});

export type Credentials = z.infer<typeof credentialsSchema>;
