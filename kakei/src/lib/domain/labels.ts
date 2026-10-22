import type {
  AccountKind,
  CategoryKind,
  TransactionType,
} from "@/lib/domain/types";

export const accountKindLabels: Record<AccountKind, string> = {
  bank: "Banco",
  cash: "Efectivo",
  wallet: "Billetera",
};

export const categoryKindLabels: Record<CategoryKind, string> = {
  income: "Ingreso",
  expense: "Gasto",
};

export const transactionTypeLabels: Record<TransactionType, string> = {
  income: "Ingreso",
  expense: "Gasto",
  donation: "Donación",
  transfer: "Transferencia",
};

export const transactionTypeActionLabels: Record<TransactionType, string> = {
  income: "Registrar ingreso",
  expense: "Registrar gasto",
  donation: "Registrar donación",
  transfer: "Transferir",
};
