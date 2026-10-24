"use client";

import {
  createContext,
  useContext,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { Pencil, Trash2 } from "lucide-react";

import { TransactionForm } from "@/components/finance/transaction-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatMoney } from "@/lib/domain/money";
import type {
  AccountBalance,
  CategorySummary,
  TagSummary,
  TransactionDisplay,
} from "@/lib/domain/types";
import { deleteTransactionAction } from "@/modules/transactions/actions";

export type TransactionFormOptions = {
  accounts: AccountBalance[];
  categories: CategorySummary[];
  tags: TagSummary[];
};

const TransactionActionsContext =
  createContext<TransactionFormOptions | null>(null);

/**
 * The ledger can show a hundred rows, so the option lists are serialized once
 * here and consumed by each row action instead of being repeated per row.
 */
export function TransactionActionsProvider({
  options,
  children,
}: {
  options: TransactionFormOptions;
  children: ReactNode;
}) {
  return (
    <TransactionActionsContext.Provider value={options}>
      {children}
    </TransactionActionsContext.Provider>
  );
}

function useTransactionFormOptions() {
  const options = useContext(TransactionActionsContext);

  if (!options) {
    throw new Error(
      "TransactionActions must be rendered inside TransactionActionsProvider",
    );
  }

  return options;
}

function deletionEffect(
  transaction: TransactionDisplay,
  accountName: string,
  counterpartName: string,
) {
  const amount = formatMoney(transaction.amount, transaction.currency);

  if (transaction.type === "income") {
    return `Se descontará ${amount} del saldo de ${accountName}.`;
  }

  if (transaction.type === "transfer") {
    return `Se devolverá ${amount} a ${accountName} y se descontará de ${counterpartName}.`;
  }

  if (transaction.type === "exchange") {
    const credited =
      transaction.counterpartAmount !== null &&
      transaction.counterpartCurrency !== null
        ? formatMoney(
            transaction.counterpartAmount,
            transaction.counterpartCurrency,
          )
        : null;

    return credited
      ? `Se devolverá ${amount} a ${accountName} y se descontarán ${credited} del saldo de ${counterpartName}.`
      : `Se devolverá ${amount} al saldo de ${accountName}.`;
  }

  return `Se devolverá ${amount} al saldo de ${accountName}.`;
}

export function TransactionActions({
  transaction,
}: {
  transaction: TransactionDisplay;
}) {
  const { accounts, categories, tags } = useTransactionFormOptions();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletePending, startDelete] = useTransition();

  const accountsById = new Map(
    accounts.map((account) => [account.id, account]),
  );
  const account = accountsById.get(transaction.accountId);
  const counterpart = transaction.counterpartAccountId
    ? accountsById.get(transaction.counterpartAccountId)
    : null;
  const accountName = account?.name ?? "la cuenta";
  const counterpartName = counterpart?.name ?? "la cuenta de destino";
  const hasClosedAccount = Boolean(
    account?.archivedAt ||
      (transaction.counterpartAccountId && counterpart?.archivedAt),
  );

  function changeDeleteOpen(nextOpen: boolean) {
    setDeleteOpen(nextOpen);
    if (!nextOpen) setDeleteError(null);
  }

  function confirmDelete() {
    setDeleteError(null);
    startDelete(async () => {
      const result = await deleteTransactionAction(transaction.id);

      if (result.status === "success") {
        setDeleteOpen(false);
      } else {
        setDeleteError(
          result.message ?? "No pudimos eliminar el movimiento.",
        );
      }
    });
  }

  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground hover:text-foreground"
        onClick={() => setEditOpen(true)}
        aria-label={`Editar ${transaction.title} del ${transaction.date}`}
        title="Editar movimiento"
      >
        <Pencil aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground hover:text-destructive"
        onClick={() => changeDeleteOpen(true)}
        aria-label={`Eliminar ${transaction.title} del ${transaction.date}`}
        title="Eliminar movimiento"
      >
        <Trash2 aria-hidden="true" />
      </Button>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Editar movimiento</DialogTitle>
            <DialogDescription>
              Corrige el tipo, el importe, las cuentas o la categoría. El saldo
              de las cuentas se recalcula con los datos nuevos.
            </DialogDescription>
          </DialogHeader>

          {editOpen && (
            <TransactionForm
              embedded
              accounts={accounts}
              categories={categories}
              tags={tags}
              today={transaction.date}
              transaction={transaction}
              onSuccess={() => setEditOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={changeDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eliminar movimiento</DialogTitle>
            <DialogDescription>
              {deletionEffect(transaction, accountName, counterpartName)}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-xs leading-5 text-muted-foreground">
            <p>
              El movimiento y sus etiquetas se eliminarán de forma permanente.
              Esta acción no se puede deshacer.
            </p>

            {hasClosedAccount && (
              <p className="rounded-md border border-border bg-muted/40 px-3 py-2">
                El movimiento usa una cuenta cerrada. Eliminarlo dejaría esa
                cuenta con un saldo distinto de cero, así que el libro no lo
                permite.
              </p>
            )}
          </div>

          {deleteError && (
            <p className="text-xs leading-5 text-destructive" role="alert">
              {deleteError}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => changeDeleteOpen(false)}
              disabled={deletePending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmDelete}
              disabled={deletePending || hasClosedAccount}
            >
              {deletePending ? "Eliminando…" : "Eliminar movimiento"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
