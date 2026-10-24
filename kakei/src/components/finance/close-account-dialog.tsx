"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Archive, ArrowLeftRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ClosingAction } from "@/lib/domain/accounts";
import { formatMoney } from "@/lib/domain/money";
import type { AccountBalance } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { archiveAccountAction } from "@/modules/accounts/actions";

/**
 * Closing an account is archiving it, and the database only allows it when the
 * derived balance is exactly zero. The dialog explains the two states instead
 * of letting the action fail after confirmation.
 *
 * Getting there is currency-bound and signed: a positive balance has to leave
 * (transfer inside its currency, exchange to another one) and a negative one
 * has to be covered. `closing` arrives already resolved from the server so the
 * client never receives every other account just to pick one.
 */
export function CloseAccountDialog({
  account,
  closing,
}: {
  account: AccountBalance;
  closing: ClosingAction;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startArchive] = useTransition();

  const isEmpty = account.balance === 0;
  const isNegative = account.balance < 0;

  function changeOpen(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) setError(null);
  }

  function confirmClose() {
    setError(null);
    startArchive(async () => {
      const result = await archiveAccountAction(account.id);

      if (result.status === "success") {
        setOpen(false);
      } else {
        setError(
          result.message ?? "No pudimos cerrar la cuenta. Inténtalo de nuevo.",
        );
      }
    });
  }

  const description = isEmpty
    ? "El saldo está en cero. Al cerrarla dejará de estar disponible para movimientos nuevos; los movimientos anteriores conservarán su nombre."
    : closing.kind === "none"
      ? "Una cuenta solo se cierra cuando su saldo es exactamente cero."
      : closing.direction === "in"
        ? "Una cuenta solo se cierra cuando su saldo es exactamente cero. Este saldo es negativo: cúbrelo hasta dejarlo en cero y vuelve a intentarlo."
        : closing.kind === "exchange"
          ? "Una cuenta solo se cierra cuando su saldo es exactamente cero. Cambia el saldo restante a otra moneda y vuelve a intentarlo."
          : "Una cuenta solo se cierra cuando su saldo es exactamente cero. Transfiere el saldo restante a otra cuenta y vuelve a intentarlo.";

  const actionLabel =
    closing.kind === "none"
      ? "Sin otra cuenta"
      : closing.direction === "in"
        ? closing.kind === "exchange"
          ? `Cubrir saldo desde ${closing.targetCurrency}`
          : "Cubrir saldo"
        : closing.kind === "exchange"
          ? `Cambiar saldo a ${closing.targetCurrency}`
          : "Transferir saldo";

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className="text-muted-foreground hover:text-foreground"
        onClick={() => changeOpen(true)}
      >
        <Archive aria-hidden="true" />
        Cerrar cuenta
      </Button>

      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cerrar «{account.name}»</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>

          <div className="rounded-md border border-border bg-muted/40 px-3 py-2.5">
            <p className="text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
              Saldo actual
            </p>
            <p
              className={cn(
                "mt-1 font-mono text-lg leading-none tabular-nums",
                isNegative ? "text-expense" : "text-foreground",
              )}
            >
              {formatMoney(account.balance, account.currency)}
            </p>
          </div>

          {!isEmpty && closing.kind === "none" && (
            <p className="text-xs leading-5 text-muted-foreground">
              Necesitas otra cuenta para {isNegative ? "cubrir" : "recibir"} el
              saldo.{" "}
              <Link
                href="/cuentas"
                className="underline underline-offset-2 hover:text-foreground"
                onClick={() => changeOpen(false)}
              >
                Crea una primero
              </Link>
              .
            </p>
          )}

          {error && (
            <p className="text-xs leading-5 text-destructive" role="alert">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => changeOpen(false)}
              disabled={pending}
            >
              {isEmpty ? "Cancelar" : "Entendido"}
            </Button>

            {isEmpty ? (
              <Button
                type="button"
                variant="destructive"
                onClick={confirmClose}
                disabled={pending}
              >
                {pending ? "Cerrando…" : "Cerrar cuenta"}
              </Button>
            ) : closing.kind === "none" ? (
              <Button type="button" disabled>
                <ArrowLeftRight aria-hidden="true" />
                {actionLabel}
              </Button>
            ) : (
              <Button
                render={<Link href={closing.href} />}
                nativeButton={false}
                onClick={() => changeOpen(false)}
              >
                <ArrowLeftRight aria-hidden="true" />
                {actionLabel}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
