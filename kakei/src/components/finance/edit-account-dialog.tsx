"use client";

import { useEffect, useId, useState } from "react";
import { useActionState } from "react";
import { Pencil } from "lucide-react";

import { FormAlert, FieldError } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { IDLE_FORM_STATE } from "@/lib/action-state";
import { impliedOpening } from "@/lib/domain/accounts";
import { formatMoney } from "@/lib/domain/money";
import type { AccountBalance } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { updateAccountAction } from "@/modules/accounts/actions";

/**
 * Editing an account covers its identity (name, notes) and its balance.
 * The balance is corrected by stating how much is in the account today: the
 * database re-derives the opening balance under a row lock. The preview
 * below the input is display only — Postgres owns the arithmetic.
 */
export function EditAccountDialog({ account }: { account: AccountBalance }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className="text-muted-foreground hover:text-foreground"
        onClick={() => setOpen(true)}
      >
        <Pencil aria-hidden="true" />
        Editar
      </Button>

      {open && (
        <EditAccountForm account={account} onDone={() => setOpen(false)} />
      )}
    </>
  );
}

function EditAccountForm({
  account,
  onDone,
}: {
  account: AccountBalance;
  onDone: () => void;
}) {
  const [state, action, pending] = useActionState(
    updateAccountAction,
    IDLE_FORM_STATE,
  );
  const [balanceText, setBalanceText] = useState(String(account.balance));
  const formId = useId();

  useEffect(() => {
    if (state.status === "success") onDone();
  }, [state.status, onDone]);

  const statedBalance = Number(balanceText.trim().replace(",", "."));
  const nextOpening =
    balanceText.trim() !== "" && Number.isFinite(statedBalance)
      ? impliedOpening(statedBalance, account.balance, account.openingBalance)
      : null;

  return (
    <Dialog open onOpenChange={(nextOpen) => !nextOpen && onDone()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar «{account.name}»</DialogTitle>
          <DialogDescription>
            Cambia el nombre, las notas o corrige cuánta plata hay en la
            cuenta.
          </DialogDescription>
        </DialogHeader>

        <form action={action} className="space-y-5">
          <FormAlert state={state} />
          <input type="hidden" name="accountId" value={account.id} />

          <div>
            <Label htmlFor={`${formId}-name`}>Nombre</Label>
            <Input
              id={`${formId}-name`}
              name="name"
              required
              maxLength={80}
              defaultValue={account.name}
              className="mt-1.5 h-10"
              aria-invalid={Boolean(state.fieldErrors?.name)}
              aria-describedby={
                state.fieldErrors?.name ? `${formId}-name-error` : undefined
              }
            />
            <div id={`${formId}-name-error`}>
              <FieldError message={state.fieldErrors?.name?.[0]} />
            </div>
          </div>

          <div>
            <Label htmlFor={`${formId}-notes`}>
              Notas <span className="font-normal text-muted-foreground">(opcional)</span>
            </Label>
            <Textarea
              id={`${formId}-notes`}
              name="notes"
              maxLength={500}
              rows={2}
              defaultValue={account.notes ?? ""}
              className="mt-1.5 min-h-20"
              aria-invalid={Boolean(state.fieldErrors?.notes)}
            />
            <FieldError message={state.fieldErrors?.notes?.[0]} />
          </div>

          <div className="rounded-md border border-border bg-muted/40 px-3 py-2.5">
            <p className="text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
              Saldo actual
            </p>
            <p className="mt-1 font-mono text-lg leading-none tabular-nums text-foreground">
              {formatMoney(account.balance, account.currency)}
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2.5">
            <div>
              <p className="text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
                Moneda
              </p>
              <p className="mt-1 font-mono text-sm text-foreground">
                {account.currency}
              </p>
            </div>
            <p className="text-[11px] leading-5 text-muted-foreground">
              Se fija al crear la cuenta y no se puede cambiar.
            </p>
          </div>

          <div>
            <Label htmlFor={`${formId}-current-balance`}>
              ¿Cuánto hay hoy en esta cuenta?
            </Label>
            <div className="relative mt-1.5">
              <span
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-xs text-muted-foreground"
                aria-hidden="true"
              >
                {account.currency}
              </span>
              <Input
                id={`${formId}-current-balance`}
                name="currentBalance"
                required
                inputMode="decimal"
                autoComplete="off"
                className="h-10 pl-12 font-mono text-base tabular-nums"
                value={balanceText}
                onChange={(event) => setBalanceText(event.target.value)}
                aria-invalid={Boolean(state.fieldErrors?.currentBalance)}
                aria-describedby={
                  state.fieldErrors?.currentBalance
                    ? `${formId}-current-balance-error`
                    : undefined
                }
              />
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Sin puntos de miles. Al guardar, el saldo inicial se ajusta para
              que el saldo de la cuenta sea exactamente esta cifra.
            </p>
            {nextOpening !== null && (
              <p
                className={cn(
                  "mt-1.5 text-xs leading-5",
                  nextOpening < 0 ? "text-expense" : "text-muted-foreground",
                )}
              >
                {nextOpening < 0
                  ? `No es posible: el saldo inicial quedaría en ${formatMoney(nextOpening, account.currency)}, y no puede ser negativo.`
                  : `El saldo inicial quedará en ${formatMoney(nextOpening, account.currency)}.`}
              </p>
            )}
            <div id={`${formId}-current-balance-error`}>
              <FieldError message={state.fieldErrors?.currentBalance?.[0]} />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={onDone}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Guardando…" : "Guardar cambios"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
