"use client";

import { useId, useState } from "react";
import { useActionState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  HeartHandshake,
  type LucideIcon,
} from "lucide-react";

import { FormAlert, FieldError } from "@/components/form-message";
import { TagPicker } from "@/components/finance/tag-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { IDLE_FORM_STATE } from "@/lib/action-state";
import {
  transactionTypeActionLabels,
  transactionTypeLabels,
} from "@/lib/domain/labels";
import type {
  AccountBalance,
  CategorySummary,
  TagSummary,
  TransactionType,
} from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { createTransactionAction } from "@/modules/transactions/actions";

const typeMeta: Record<
  TransactionType,
  { icon: LucideIcon; className: string }
> = {
  expense: { icon: ArrowUpRight, className: "text-expense" },
  income: { icon: ArrowDownLeft, className: "text-income" },
  donation: { icon: HeartHandshake, className: "text-donation" },
  transfer: { icon: ArrowLeftRight, className: "text-primary" },
};

const typeOrder: TransactionType[] = [
  "expense",
  "income",
  "donation",
  "transfer",
];

export function TransactionForm({
  accounts,
  categories,
  tags,
  today,
  initialType = "expense",
  initialAccountId,
}: {
  accounts: AccountBalance[];
  categories: CategorySummary[];
  tags: TagSummary[];
  today: string;
  initialType?: TransactionType;
  initialAccountId?: string;
}) {
  const [state, action, pending] = useActionState(
    createTransactionAction,
    IDLE_FORM_STATE,
  );
  const formId = useId();

  const startingAccount =
    accounts.find((account) => account.id === initialAccountId) ?? accounts[0];
  const startingType: TransactionType =
    initialType === "transfer" && accounts.length < 2 ? "expense" : initialType;

  const [type, setType] = useState<TransactionType>(startingType);
  const [accountId, setAccountId] = useState(startingAccount?.id ?? "");
  const [counterpartAccountId, setCounterpartAccountId] = useState(
    accounts.find((account) => account.id !== startingAccount?.id)?.id ?? "",
  );
  // React resets the form after a successful action, including its hidden
  // inputs. Remounting the picker clears its chips at the same moment.
  const [formReset, setFormReset] = useState(0);

  if (accounts.length === 0) {
    return (
      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-medium text-foreground">
          Nuevo movimiento
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Primero crea la cuenta donde vive tu dinero. Después podrás registrar
          gastos, ingresos y transferencias.
        </p>
        <Button
          render={<a href="/cuentas" />}
          nativeButton={false}
          className="mt-4"
          variant="outline"
        >
          Crear una cuenta
        </Button>
      </section>
    );
  }

  const expectedKind = type === "income" ? "income" : "expense";
  const categoryOptions = categories.filter(
    (category) => category.kind === expectedKind,
  );
  const isTransfer = type === "transfer";
  const destinationAccounts = accounts.filter(
    (account) => account.id !== accountId,
  );

  function changeType(nextType: TransactionType) {
    setType(nextType);
  }

  function changeAccount(nextAccountId: string) {
    setAccountId(nextAccountId);
    if (counterpartAccountId === nextAccountId) {
      setCounterpartAccountId(
        accounts.find((account) => account.id !== nextAccountId)?.id ?? "",
      );
    }
  }

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div>
        <h2 className="text-base font-medium text-foreground">
          Nuevo movimiento
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Se guarda en el acto y actualiza el saldo de la cuenta.
        </p>
      </div>

      <form
        action={action}
        onReset={() => setFormReset((reset) => reset + 1)}
        className="mt-5 space-y-4"
      >
        <FormAlert state={state} />

        <fieldset>
          <legend className="text-sm font-medium text-foreground">Tipo</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {typeOrder.map((option) => {
              const meta = typeMeta[option];
              const Icon = meta.icon;
              const disabled = option === "transfer" && accounts.length < 2;

              return (
                <label
                  key={option}
                  className={cn(
                    "flex h-10 cursor-pointer items-center gap-2 rounded-md border border-input px-2.5 text-sm text-muted-foreground transition-colors",
                    "has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:checked]:font-medium has-[:checked]:text-primary",
                    "focus-within:ring-3 focus-within:ring-ring/20",
                    disabled && "cursor-not-allowed opacity-45",
                  )}
                >
                  <input
                    type="radio"
                    name="type"
                    value={option}
                    checked={type === option}
                    disabled={disabled}
                    onChange={() => changeType(option)}
                    className="sr-only"
                  />
                  <Icon
                    className={cn("size-3.5", meta.className)}
                    aria-hidden="true"
                  />
                  {transactionTypeLabels[option]}
                </label>
              );
            })}
          </div>
          <FieldError message={state.fieldErrors?.type?.[0]} />
        </fieldset>

        <div>
          <Label htmlFor={`${formId}-amount`}>Importe</Label>
          <div className="relative mt-1.5">
            <span
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-sm text-muted-foreground"
              aria-hidden="true"
            >
              $
            </span>
            <Input
              id={`${formId}-amount`}
              name="amount"
              required
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              className="h-10 pl-7 font-mono text-base tabular-nums"
              aria-invalid={Boolean(state.fieldErrors?.amount)}
            />
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Sin puntos de miles. Puedes usar coma o punto para los decimales.
          </p>
          <FieldError message={state.fieldErrors?.amount?.[0]} />
        </div>

        <div>
          <Label htmlFor={`${formId}-account`}>
            {isTransfer ? "Desde" : "Cuenta"}
          </Label>
          <NativeSelect
            id={`${formId}-account`}
            name="accountId"
            value={accountId}
            onChange={(event) => changeAccount(event.target.value)}
            className="mt-1.5"
            aria-invalid={Boolean(state.fieldErrors?.accountId)}
          >
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </NativeSelect>
          <FieldError message={state.fieldErrors?.accountId?.[0]} />
        </div>

        {isTransfer ? (
          <div>
            <Label htmlFor={`${formId}-counterpart`}>Hacia</Label>
            <NativeSelect
              id={`${formId}-counterpart`}
              name="counterpartAccountId"
              value={counterpartAccountId}
              onChange={(event) =>
                setCounterpartAccountId(event.target.value)
              }
              className="mt-1.5"
              aria-invalid={Boolean(state.fieldErrors?.counterpartAccountId)}
            >
              <option value="">Elige una cuenta</option>
              {destinationAccounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </NativeSelect>
            <FieldError
              message={state.fieldErrors?.counterpartAccountId?.[0]}
            />
          </div>
        ) : (
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <Label htmlFor={`${formId}-category`}>Categoría</Label>
              <a
                href="/categorias"
                className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
              >
                Gestionar
              </a>
            </div>
            <NativeSelect
              key={type}
              id={`${formId}-category`}
              name="categoryId"
              defaultValue=""
              className="mt-1.5"
              aria-invalid={Boolean(state.fieldErrors?.categoryId)}
            >
              <option value="">Sin categoría</option>
              {categoryOptions.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </NativeSelect>
            {categoryOptions.length === 0 && (
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                No hay categorías de{" "}
                {expectedKind === "income" ? "ingreso" : "gasto"} todavía.
                Puedes guardar el movimiento sin categoría o{" "}
                <a
                  href="/categorias"
                  className="underline underline-offset-2 hover:text-foreground"
                >
                  crear una
                </a>
                .
              </p>
            )}
            <FieldError message={state.fieldErrors?.categoryId?.[0]} />
          </div>
        )}

        {!isTransfer && <TagPicker key={formReset} tags={tags} />}

        <div>
          <Label htmlFor={`${formId}-date`}>Fecha</Label>
          <Input
            id={`${formId}-date`}
            name="occurredOn"
            type="date"
            defaultValue={today}
            required
            className="mt-1.5 h-10"
            aria-invalid={Boolean(state.fieldErrors?.occurredOn)}
          />
          <FieldError message={state.fieldErrors?.occurredOn?.[0]} />
        </div>

        <div>
          <Label htmlFor={`${formId}-note`}>
            Nota{" "}
            <span className="font-normal text-muted-foreground">
              (opcional)
            </span>
          </Label>
          <Textarea
            id={`${formId}-note`}
            name="note"
            rows={2}
            maxLength={500}
            placeholder="Ej. Mercado de la semana"
            className="mt-1.5 min-h-16"
            aria-invalid={Boolean(state.fieldErrors?.note)}
          />
          <FieldError message={state.fieldErrors?.note?.[0]} />
        </div>

        <Button type="submit" disabled={pending} className="h-10 w-full">
          {pending
            ? "Guardando…"
            : transactionTypeActionLabels[type]}
        </Button>
      </form>
    </section>
  );
}
