import type {
  AccountKind,
  CategoryKind,
  SupportedCurrency,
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
  exchange: "Cambio de divisas",
};

export const transactionTypeActionLabels: Record<TransactionType, string> = {
  income: "Registrar ingreso",
  expense: "Registrar gasto",
  donation: "Registrar donación",
  transfer: "Transferir",
  exchange: "Cambiar divisas",
};

export const currencyLabels: Record<SupportedCurrency, string> = {
  COP: "COP · Peso colombiano",
  USD: "USD · Dólar estadounidense",
  EUR: "EUR · Euro",
  MXN: "MXN · Peso mexicano",
  BRL: "BRL · Real brasileño",
  GBP: "GBP · Libra esterlina",
  JPY: "JPY · Yen japonés",
  CLP: "CLP · Peso chileno",
  PEN: "PEN · Sol peruano",
  ARS: "ARS · Peso argentino",
  CAD: "CAD · Dólar canadiense",
};
