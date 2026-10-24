import { z } from "zod";

import { accountKinds, supportedCurrencies } from "@/lib/domain/types";

export const accountKindSchema = z.enum(accountKinds);
export const currencySchema = z.enum(supportedCurrencies);

const accountNameField = z
  .string()
  .trim()
  .min(1, "El nombre de la cuenta es obligatorio")
  .max(80, "El nombre no puede superar los 80 caracteres");

const accountNotesField = z
  .string()
  .trim()
  .max(500, "Las notas no pueden superar los 500 caracteres")
  .nullish();

/**
 * Balances travel as validated decimal strings ("0" included), never through
 * a float. Distinct from the movement amount: zero is a legitimate balance
 * ("me quedé en cero"), negative can never be — the opening stays >= 0.
 */
export const balanceInputSchema = z
  .string()
  .trim()
  .regex(
    /^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/,
    "El saldo debe ser un número con un máximo de 2 decimales",
  )
  .refine(
    (value) => Number(value) >= 0,
    "El saldo no puede ser negativo",
  );

export const accountInputSchema = z.object({
  name: accountNameField,
  kind: accountKindSchema,
  currency: currencySchema.default("COP"),
  notes: accountNotesField,
  openingBalance: balanceInputSchema.nullish(),
});

export type AccountInput = z.infer<typeof accountInputSchema>;

export const accountEditSchema = z.object({
  accountId: z.uuid("La cuenta no es válida"),
  name: accountNameField,
  notes: accountNotesField,
  currentBalance: balanceInputSchema,
});

export type AccountEdit = z.infer<typeof accountEditSchema>;
