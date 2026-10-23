"use client";

import { useActionState, useEffect, useId, useState } from "react";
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
  TransactionDisplay,
  TransactionType,
} from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import {
  createTransactionAction,
  updateTransactionAction,
} from "@/modules/transactions/actions";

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

function expectedKindFor(type: TransactionType) {
  return type === "income" ? "income" : "expense";
}

export function TransactionForm({
  accounts,
  categories,
  tags,
  today,
  initialType = "expense",
  initialAccountId,
  transaction,
  embedded = false,
  onSuccess,
}: {
  accounts: AccountBalance[];
  categories: CategorySummary[];
  tags: TagSummary[];
  today: string;
  initialType?: TransactionType;
  initialAccountId?: string;
  /** When present the form edits that movement instead of creating one. */
  transaction?: TransactionDisplay;
  /** The dialog already provides the title, so the card chrome is omitted. */
  embedded?: boolean;
  onSuccess?: () => void;
}) {
  const editing = transaction !== undefined;

  // Create offers active accounts only. Edit also keeps the accounts the
  // movement already names, so a historical row can be annotated even after
  // one of its accounts was closed.
  const availableAccounts = editing
    ? accounts.filter(
        (account) =>
          !account.archivedAt ||
          account.id === transaction.accountId ||
          account.id === transaction.counterpartAccountId,
      )
    : accounts.filter((account) => !account.archivedAt);

  const availableCategories = editing
    ? categories.filter(
        (category) =>
          !category.archivedAt || category.id === transaction.categoryId,
      )
    : categories.filter((category) => !category.archivedAt);

  const activeTags = tags.filter((tag) => !tag.archivedAt);
  const availableTags = editing
    ? [
        ...activeTags,
        ...transaction.tags
          .filter((tag) => !activeTags.some((active) => active.id === tag.id))
          .map((tag) => ({ ...tag, movements: 0, archivedAt: null })),
      ]
    : activeTags;

  const startingAccount = editing
    ? availableAccounts.find(
        (account) => account.id === transaction.accountId,
      )
    : (availableAccounts.find(
        (account) => account.id === initialAccountId,
      ) ?? availableAccounts[0]);

  const startingType: TransactionType = editing
    ? transaction.type
    : initialType === "transfer" && availableAccounts.length < 2
      ? "expense"
      : initialType;

  const startingCounterpart = editing
    ? (transaction.counterpartAccountId ?? "")
    : (availableAccounts.find(
        (account) => account.id !== startingAccount?.id,
      )?.id ?? "");

  const [state, action, pending] = useActionState(
    editing ? updateTransactionAction : createTransactionAction,
    IDLE_FORM_STATE,
  );
  const formId = useId();

  const [type, setType] = useState<TransactionType>(startingType);
  const [accountId, setAccountId] = useState(startingAccount?.id ?? "");
  const [counterpartAccountId, setCounterpartAccountId] =
    useState(startingCounterpart);
  const [categoryId, setCategoryId] = useState(
    editing ? (transaction.categoryId ?? "") : "",
  );
  // React resets the form after a successful action, including its hidden
  // inputs. Remounting the picker clears its chips at the same moment.
  const [formReset, setFormReset] = useState(0);

  useEffect(() => {
    if (state.status === "success" && onSuccess) onSuccess();
  }, [state.status, onSuccess]);

  if (availableAccounts.length === 0) {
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

  const expectedKind = expectedKindFor(type);
  const categoryOptions = availableCategories.filter(
    (category) => category.kind === expectedKind,
  );
  const isTransfer = type === "transfer";
  const destinationAccounts = availableAccounts.filter(
    (account) => account.id !== accountId,
  );
  const hasClosedAccount =
    editing &&
    accounts.some(
      (account) =>
        account.archivedAt !== null &&
        (account.id === transaction.accountId ||
          account.id === transaction.counterpartAccountId),
    );

  function changeType(nextType: TransactionType) {
    setType(nextType);

    if (nextType === "transfer") {
      setCategoryId("");
      if (!counterpartAccountId || counterpartAccountId === accountId) {
        setCounterpartAccountId(
          availableAccounts.find((account) => account.id !== accountId)?.id ??
            "",
        );
      }
      return;
    }

    const current = availableCategories.find(
      (category) => category.id === categoryId,
    );
    if (current && current.kind !== expectedKindFor(nextType)) {
      setCategoryId("");
    }
  }

  function changeAccount(nextAccountId: string) {
    setAccountId(nextAccountId);
    if (counterpartAccountId === nextAccountId) {
      setCounterpartAccountId(
        availableAccounts.find(
          (account) => account.id !== nextAccountId,
        )?.id ?? "",
      );
    }
  }

  const content = (
    <>
      {!embedded && (
        <div>
          <h2 className="text-base font-medium text-foreground">
            {editing ? "Editar movimiento" : "Nuevo movimiento"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {editing
              ? "Corrige el tipo, el importe, la cuenta o la categoría. El saldo se ajusta solo."
              : "Se guarda en el acto y actualiza el saldo de la cuenta."}
          </p>
        </div>
      )}

      <form
        action={action}
        onReset={() => setFormReset((reset) => reset + 1)}
        className={cn("space-y-4", !embedded && "mt-5")}
      >
        {editing && <input type="hidden" name="id" value={transaction.id} />}

        <FormAlert state={state} />

        {hasClosedAccount && (
          <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs leading-5 text-muted-foreground">
            Este movimiento pertenece a una cuenta cerrada. Puedes cambiar la
            fecha, la categoría, la nota y las etiquetas; el importe, el tipo y
            las cuentas no.
          </p>
        )}

        <fieldset>
          <legend className="text-sm font-medium text-foreground">Tipo</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {typeOrder.map((option) => {
              const meta = typeMeta[option];
              const Icon = meta.icon;
              const disabled = option === "transfer" && availableAccounts.length < 2;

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
              defaultValue={editing ? String(transaction.amount) : undefined}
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
            {availableAccounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
                {account.archivedAt ? " (cerrada)" : ""}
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
                  {account.archivedAt ? " (cerrada)" : ""}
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
              id={`${formId}-category`}
              name="categoryId"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className="mt-1.5"
              aria-invalid={Boolean(state.fieldErrors?.categoryId)}
            >
              <option value="">Sin categoría</option>
              {categoryOptions.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                  {category.archivedAt ? " (archivada)" : ""}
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

        {!isTransfer && (
          <TagPicker
            key={formReset}
            tags={availableTags}
            initialTags={editing ? transaction.tags : []}
          />
        )}

        <div>
          <Label htmlFor={`${formId}-date`}>Fecha</Label>
          <Input
            id={`${formId}-date`}
            name="occurredOn"
            type="date"
            defaultValue={editing ? transaction.date : today}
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
            defaultValue={editing ? (transaction.note ?? "") : undefined}
            placeholder="Ej. Mercado de la semana"
            className="mt-1.5 min-h-16"
            aria-invalid={Boolean(state.fieldErrors?.note)}
          />
          <FieldError message={state.fieldErrors?.note?.[0]} />
        </div>

        <Button type="submit" disabled={pending} className="h-10 w-full">
          {pending
            ? "Guardando…"
            : editing
              ? "Guardar cambios"
              : transactionTypeActionLabels[type]}
        </Button>
      </form>
    </>
  );

  if (embedded) return content;

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      {content}
    </section>
  );
}
