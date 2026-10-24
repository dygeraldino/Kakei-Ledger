import { z } from "zod";

import { MAX_TRANSACTION_TAGS, transactionTypes } from "@/lib/domain/types";

export const transactionTypeSchema = z.enum(transactionTypes);

/**
 * Amounts travel as validated decimal strings so no binary float ever
 * touches the value before it reaches NUMERIC(16,2). Up to 12 integer
 * digits keeps Number() exact when mapping for the Supabase client.
 */
export const amountInputSchema = z
  .string()
  .trim()
  .regex(
    /^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/,
    "El importe debe ser un número con un máximo de 2 decimales",
  )
  .refine((value) => Number(value) > 0, "El importe debe ser mayor que cero");

const commonFields = {
  amount: amountInputSchema,
  occurredOn: z.iso.date("La fecha debe tener el formato AAAA-MM-DD"),
  note: z
    .string()
    .trim()
    .max(500, "La nota no puede superar los 500 caracteres")
    .nullish(),
};

const tagIdsField = z
  .array(z.uuid("La etiqueta no es válida"))
  .max(
    MAX_TRANSACTION_TAGS,
    `Un movimiento puede llevar hasta ${MAX_TRANSACTION_TAGS} etiquetas`,
  )
  .default([]);

export const transactionInputSchema = z
  .discriminatedUnion("type", [
    z.object({
      type: z.literal("income"),
      ...commonFields,
      accountId: z.uuid("La cuenta no es válida"),
      categoryId: z.uuid("La categoría no es válida").nullish(),
      tagIds: tagIdsField,
    }),
    z.object({
      type: z.literal("expense"),
      ...commonFields,
      accountId: z.uuid("La cuenta no es válida"),
      categoryId: z.uuid("La categoría no es válida").nullish(),
      tagIds: tagIdsField,
    }),
    z.object({
      type: z.literal("donation"),
      ...commonFields,
      accountId: z.uuid("La cuenta no es válida"),
      categoryId: z.uuid("La categoría no es válida").nullish(),
      tagIds: tagIdsField,
    }),
    z.object({
      type: z.literal("transfer"),
      ...commonFields,
      accountId: z.uuid("La cuenta de origen no es válida"),
      counterpartAccountId: z.uuid("La cuenta de destino no es válida"),
    }),
    z.object({
      type: z.literal("exchange"),
      ...commonFields,
      counterpartAmount: amountInputSchema,
      accountId: z.uuid("La cuenta de origen no es válida"),
      counterpartAccountId: z.uuid("La cuenta de destino no es válida"),
    }),
  ])
  .refine(
    (transaction) =>
      (transaction.type !== "transfer" && transaction.type !== "exchange") ||
      transaction.accountId !== transaction.counterpartAccountId,
    {
      message: "La cuenta de destino debe ser distinta de la de origen",
      path: ["counterpartAccountId"],
    },
  );

export type TransactionInput = z.input<typeof transactionInputSchema>;
