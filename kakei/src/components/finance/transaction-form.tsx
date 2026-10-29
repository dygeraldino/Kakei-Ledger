"use client";

import {
  useActionState,
  useEffect,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  HeartHandshake,
  Repeat,
  type LucideIcon,
} from "lucide-react";

import { FormAlert, FieldError } from "@/components/form-message";
import { TagPicker } from "@/components/finance/tag-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { IDLE_FORM_STATE, type FormActionState } from "@/lib/action-state";
import {
  transactionTypeActionLabels,
  transactionTypeLabels,
} from "@/lib/domain/labels";
import {
  amountCentsFor,
  counterpartCents,
  formatAmount,
  formatRate,
  parseAmountCents,
  parseRateMicros,
  rateAsNumber,
  rateMicrosFor,
} from "@/lib/domain/exchange";
import { formatExchangeRate } from "@/lib/domain/transactions";
import type {
  AccountBalance,
  CategorySummary,
  SupportedCurrency,
  TagSummary,
  TransactionDisplay,
  TransactionType,
} from "@/lib/domain/types";
import {
  clampDateToToday,
  readLastMovementDate,
  storeLastMovementDate,
} from "@/lib/preferences";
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
  transfer: { icon: ArrowLeftRight, className: "text-transfer" },
  exchange: { icon: Repeat, className: "text-transfer" },
};

const typeOrder: TransactionType[] = [
  "expense",
  "income",
  "donation",
  "transfer",
  "exchange",
];

const subscribeToNothing = () => () => {};

/**
 * The creation action plus the date convenience: when the movement commits,
 * the date it carries becomes the one the next registration starts from.
 * The form already resets itself on any resolution, so the stored date and
 * the field agree either way.
 */
async function createTransactionStoringDate(
  previousState: FormActionState,
  formData: FormData,
) {
  const result = await createTransactionAction(previousState, formData);

  if (result.status === "success") {
    const occurredOn = formData.get("occurredOn");
    if (typeof occurredOn === "string" && occurredOn.length > 0) {
      storeLastMovementDate(occurredOn);
    }
  }

  return result;
}

/**
 * The stored date is external state the server cannot see, so the server and
 * the hydration pass render with "today" and React settles on the stored one
 * right after hydrating. useSyncExternalStore keeps that correction from
 * turning into a hydration warning.
 */
function useLastMovementDateFallback(today: string) {
  return useSyncExternalStore(
    subscribeToNothing,
    () => clampDateToToday(readLastMovementDate(), today),
    () => today,
  );
}

function expectedKindFor(type: TransactionType) {
  return type === "income" ? "income" : "expense";
}

function isInternalType(type: TransactionType) {
  return type === "transfer" || type === "exchange";
}

/**
 * Accounts a movement of this type can target. A transfer stays inside one
 * currency; an exchange is defined by the two currencies differing, so each
 * type only offers the destinations the database will accept.
 */
function destinationsFor(
  accounts: AccountBalance[],
  type: TransactionType,
  sourceId: string,
): AccountBalance[] {
  if (!isInternalType(type)) {
    return [];
  }

  const source = accounts.find((account) => account.id === sourceId);
  if (!source) {
    return [];
  }

  return accounts.filter(
    (account) =>
      account.id !== sourceId &&
      (type === "transfer"
        ? account.currency === source.currency
        : account.currency !== source.currency),
  );
}

function hasSameCurrencyPair(accounts: AccountBalance[]) {
  return accounts.some((account) =>
    accounts.some(
      (other) => other.id !== account.id && other.currency === account.currency,
    ),
  );
}

function hasDifferentCurrencyPair(accounts: AccountBalance[]) {
  return (
    new Set(accounts.map((account) => account.currency)).size > 1 &&
    accounts.length > 1
  );
}

export function TransactionForm({
  accounts,
  categories,
  tags,
  today,
  initialType = "expense",
  initialAccountId,
  initialCounterpartAccountId,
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
  /** Preselects the destination, e.g. the account a closing flow must zero. */
  initialCounterpartAccountId?: string;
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

  const transferPossible = hasSameCurrencyPair(availableAccounts);
  const exchangePossible = hasDifferentCurrencyPair(availableAccounts);

  const startingAccount = editing
    ? availableAccounts.find(
        (account) => account.id === transaction.accountId,
      )
    : (availableAccounts.find(
        (account) => account.id === initialAccountId,
      ) ?? availableAccounts[0]);

  const startingType: TransactionType = editing
    ? transaction.type
    : initialType === "transfer" && !transferPossible
      ? "expense"
      : initialType === "exchange" && !exchangePossible
        ? "expense"
        : initialType;

  const startingDestinations = destinationsFor(
    availableAccounts,
    startingType,
    startingAccount?.id ?? "",
  );
  const preferredCounterpart = startingDestinations.find(
    (account) => account.id === initialCounterpartAccountId,
  )?.id;

  const startingCounterpart = editing
    ? (transaction.counterpartAccountId ?? "")
    : (preferredCounterpart ?? startingDestinations[0]?.id ?? "");

  const [state, action, pending] = useActionState(
    editing ? updateTransactionAction : createTransactionStoringDate,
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
  const [amount, setAmount] = useState(
    editing ? String(transaction.amount) : "",
  );
  const [counterpartAmount, setCounterpartAmount] = useState(
    editing && transaction.counterpartAmount !== null
      ? String(transaction.counterpartAmount)
      : "",
  );
  // Modo A leaves the rate derived from the two amounts. Modo B locks a rate
  // and derives whichever amount the user is not typing.
  const [rate, setRate] = useState("");
  const [rateLocked, setRateLocked] = useState(false);
  // React resets the form after a successful action, including its hidden
  // inputs. Remounting the picker clears its chips at the same moment.
  const [formReset, setFormReset] = useState(0);

  // The date behaves like the type: it stays for the next registration. The
  // value the user touches wins over the stored or movement date; editing
  // always starts from that movement's date.
  const storedDate = useLastMovementDateFallback(today);
  const [userDate, setUserDate] = useState<string | null>(null);
  const currentDate =
    userDate ?? (editing ? transaction.date : storedDate);

  useEffect(() => {
    if (state.status === "success" && onSuccess) onSuccess();
  }, [state.status, onSuccess]);

  // React resets the form after a successful action; the controlled exchange
  // fields have to clear at the same moment, so they are reset here instead of
  // in an effect that would re-render twice.
  function resetForm() {
    setFormReset((reset) => reset + 1);

    if (editing) return;

    setAmount("");
    setCounterpartAmount("");
    setRate("");
    setRateLocked(false);
  }

  const isExchange = type === "exchange";
  const isInternal = isInternalType(type);
  const sourceAccount = availableAccounts.find(
    (account) => account.id === accountId,
  );
  const destinationAccount = availableAccounts.find(
    (account) => account.id === counterpartAccountId,
  );
  const sourceCurrency: SupportedCurrency = sourceAccount?.currency ?? "COP";
  const destinationCurrency: SupportedCurrency | undefined =
    destinationAccount?.currency;

  // Modo A: the rate is whatever the two typed amounts imply.
  const impliedRate = useMemo(() => {
    const debited = parseAmountCents(amount);
    const credited = parseAmountCents(counterpartAmount);

    if (debited === null || credited === null) return null;

    return rateMicrosFor(debited, credited);
  }, [amount, counterpartAmount]);

  if (availableAccounts.length === 0) {
    return (
      <section className="rounded-lg border border-border bg-card shadow-kcard p-5">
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
  const destinationAccounts = destinationsFor(
    availableAccounts,
    type,
    accountId,
  );
  const hasClosedAccount =
    editing &&
    accounts.some(
      (account) =>
        account.archivedAt !== null &&
        (account.id === transaction.accountId ||
          account.id === transaction.counterpartAccountId),
    );

  /** The rate the user is working with, typed in Modo B or implied in Modo A. */
  const activeRate = rateLocked ? parseRateMicros(rate) : impliedRate;

  const rateLabel =
    activeRate !== null && destinationCurrency
      ? `1 ${sourceCurrency} = ${formatExchangeRate(rateAsNumber(activeRate))} ${destinationCurrency}`
      : null;

  /**
   * Keeps the destination valid for the new mode or source account. The
   * credited amount is denominated in the destination's currency, so it is
   * dropped when that currency changes instead of being silently reinterpreted.
   */
  function syncDestination(nextType: TransactionType, nextSourceId: string) {
    const options = destinationsFor(availableAccounts, nextType, nextSourceId);
    const nextCounterpart = options.some(
      (account) => account.id === counterpartAccountId,
    )
      ? counterpartAccountId
      : (options[0]?.id ?? "");

    const currencyOf = (id: string) =>
      availableAccounts.find((account) => account.id === id)?.currency;
    const previousCurrency = currencyOf(counterpartAccountId);
    const nextCurrency = currencyOf(nextCounterpart);

    if (nextCounterpart !== counterpartAccountId) {
      setCounterpartAccountId(nextCounterpart);
    }

    if (nextCurrency !== previousCurrency) {
      setCounterpartAmount("");
    }
  }

  function changeType(nextType: TransactionType) {
    setType(nextType);

    if (isInternalType(nextType)) {
      setCategoryId("");
      syncDestination(nextType, accountId);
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

    if (!isInternal) return;

    syncDestination(type, nextAccountId);
  }

  function changeCounterpart(nextId: string) {
    setCounterpartAccountId(nextId);

    const destination = availableAccounts.find(
      (account) => account.id === nextId,
    );
    const debited = parseAmountCents(amount);
    const micros = parseRateMicros(rate);

    // The credited amount belongs to the previous destination's currency, so
    // it can only survive a currency change through a fixed rate.
    if (destination && destination.currency !== destinationCurrency) {
      if (rateLocked && debited !== null && micros !== null) {
        const credited = counterpartCents(debited, micros);
        setCounterpartAmount(credited > 0n ? formatAmount(credited) : "");
      } else {
        setCounterpartAmount("");
      }
    }
  }

  function changeAmount(nextAmount: string) {
    setAmount(nextAmount);

    if (!rateLocked) return;

    const debited = parseAmountCents(nextAmount);
    const micros = parseRateMicros(rate);

    if (debited === null || micros === null) return;

    const credited = counterpartCents(debited, micros);
    if (credited > 0n) {
      setCounterpartAmount(formatAmount(credited));
    }
  }

  function changeCounterpartAmount(nextAmount: string) {
    setCounterpartAmount(nextAmount);

    if (!rateLocked) return;

    const credited = parseAmountCents(nextAmount);
    const micros = parseRateMicros(rate);

    if (credited === null || micros === null) return;

    const debited = amountCentsFor(credited, micros);
    if (debited !== null && debited > 0n) {
      setAmount(formatAmount(debited));
    }
  }

  function changeRate(nextRate: string) {
    setRate(nextRate);

    const micros = parseRateMicros(nextRate);
    const debited = parseAmountCents(amount);

    if (micros === null || debited === null) return;

    const credited = counterpartCents(debited, micros);
    if (credited > 0n) {
      setCounterpartAmount(formatAmount(credited));
    }
  }

  function toggleRateLock() {
    setRateLocked((locked) => {
      if (!locked && impliedRate !== null) {
        setRate(formatRate(impliedRate));
      }

      return !locked;
    });
  }

  const amountField = (
    <div>
      <Label htmlFor={`${formId}-amount`}>
        {isExchange ? `Monto a debitar (${sourceCurrency})` : "Importe"}
      </Label>
      <div className="relative mt-1.5">
        <span
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-xs text-muted-foreground"
          aria-hidden="true"
        >
          {sourceCurrency}
        </span>
        <Input
          id={`${formId}-amount`}
          name="amount"
          required
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          value={amount}
          onChange={(event) => changeAmount(event.target.value)}
          className="h-10 pl-12 font-mono text-base tabular-nums"
          aria-invalid={Boolean(state.fieldErrors?.amount)}
        />
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Sin puntos de miles. Puedes usar coma o punto para los decimales.
      </p>
      <FieldError message={state.fieldErrors?.amount?.[0]} />
    </div>
  );

  const accountField = (
    <div>
      <Label htmlFor={`${formId}-account`}>
        {isExchange ? "Cuenta origen" : isInternal ? "Desde" : "Cuenta"}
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
            {account.name} · {account.currency}
            {account.archivedAt ? " (cerrada)" : ""}
          </option>
        ))}
      </NativeSelect>
      <FieldError message={state.fieldErrors?.accountId?.[0]} />
    </div>
  );

  const destinationField = (
    <div>
      <Label htmlFor={`${formId}-counterpart`}>
        {isExchange
          ? `Cuenta destino${destinationCurrency ? ` (${destinationCurrency})` : ""}`
          : "Hacia"}
      </Label>
      <NativeSelect
        id={`${formId}-counterpart`}
        name="counterpartAccountId"
        value={counterpartAccountId}
        onChange={(event) => changeCounterpart(event.target.value)}
        className="mt-1.5"
        aria-invalid={Boolean(state.fieldErrors?.counterpartAccountId)}
      >
        <option value="">Elige una cuenta</option>
        {destinationAccounts.map((account) => (
          <option key={account.id} value={account.id}>
            {account.name} · {account.currency}
            {account.archivedAt ? " (cerrada)" : ""}
          </option>
        ))}
      </NativeSelect>
      {destinationAccounts.length === 0 && (
        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
          {isExchange
            ? "Necesitas una cuenta en otra moneda para registrar un cambio."
            : "Necesitas otra cuenta en la misma moneda para transferir."}
        </p>
      )}
      <FieldError message={state.fieldErrors?.counterpartAccountId?.[0]} />
    </div>
  );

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
        onReset={resetForm}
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
          <legend className="text-[13px] font-medium text-foreground">
            Tipo
          </legend>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {typeOrder.map((option) => {
              const meta = typeMeta[option];
              const Icon = meta.icon;
              const unavailable =
                (option === "transfer" && !transferPossible) ||
                (option === "exchange" && !exchangePossible);
              const disabled = unavailable && option !== type;

              return (
                <label
                  key={option}
                  className={cn(
                    "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-input px-3 text-[13px] text-muted-foreground transition-colors",
                    "has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:font-medium has-[:checked]:text-primary-foreground",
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
                    className={cn(
                      "size-3.5",
                      type === option ? "text-primary-foreground" : meta.className,
                    )}
                    aria-hidden="true"
                  />
                  {transactionTypeLabels[option]}
                </label>
              );
            })}
          </div>
          <FieldError message={state.fieldErrors?.type?.[0]} />
        </fieldset>

        {isExchange ? (
          <fieldset className="space-y-4 rounded-lg border border-border/70 p-3">
            <legend className="px-1 text-sm font-medium text-foreground">
              Cambio de divisas
            </legend>

            {/* One column: the form lives in a 380px sidebar, and two
                columns truncate "Cuenta · MONEDA" inside the selects. */}
            <div className="space-y-3">
              {accountField}
              {amountField}
              {destinationField}

              <div>
                <Label htmlFor={`${formId}-counterpart-amount`}>
                  Monto a acreditar
                  {destinationCurrency ? ` (${destinationCurrency})` : ""}
                </Label>
                <div className="relative mt-1.5">
                  <span
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-xs text-muted-foreground"
                    aria-hidden="true"
                  >
                    {destinationCurrency ?? "—"}
                  </span>
                  <Input
                    id={`${formId}-counterpart-amount`}
                    name="counterpartAmount"
                    required
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0"
                    value={counterpartAmount}
                    onChange={(event) =>
                      changeCounterpartAmount(event.target.value)
                    }
                    className="h-10 pl-12 font-mono text-base tabular-nums"
                    aria-invalid={Boolean(state.fieldErrors?.counterpartAmount)}
                  />
                </div>
                <FieldError
                  message={state.fieldErrors?.counterpartAmount?.[0]}
                />
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-3">
                <Label htmlFor={`${formId}-rate`}>Tasa de cambio</Label>
                <Button
                  type="button"
                  variant={rateLocked ? "default" : "ghost"}
                  size="sm"
                  onClick={toggleRateLock}
                  aria-pressed={rateLocked}
                  className="h-7 gap-1.5 px-2 text-[11px]"
                >
                  {rateLocked ? "Tasa fija" : "Fijar tasa"}
                </Button>
              </div>
              <Input
                id={`${formId}-rate`}
                inputMode="decimal"
                autoComplete="off"
                placeholder="Ej. 3900"
                value={
                  rateLocked
                    ? rate
                    : impliedRate !== null
                      ? formatRate(impliedRate)
                      : ""
                }
                onChange={(event) => changeRate(event.target.value)}
                readOnly={!rateLocked}
                className={cn(
                  "mt-1.5 h-10 font-mono text-base tabular-nums",
                  !rateLocked && "bg-muted/40",
                )}
                aria-describedby={`${formId}-rate-hint`}
              />
              <p
                id={`${formId}-rate-hint`}
                className="mt-1 text-[11px] leading-5 text-muted-foreground"
              >
                {rateLocked
                  ? "La tasa manda: al escribir un monto, el otro se calcula."
                  : "Escribe ambos montos y la tasa se calcula sola."}
                {rateLabel ? (
                  <span className="ml-1 font-medium text-foreground">
                    {rateLabel}
                  </span>
                ) : null}
              </p>
            </div>

            <p className="text-[11px] leading-5 text-muted-foreground">
              El cambio se registra como una sola operación: resta el monto
              debitado de la cuenta origen y suma el acreditado en la destino.
              No lleva categoría ni etiquetas.
            </p>
          </fieldset>
        ) : (
          <>
            {amountField}
            {accountField}

            {isInternal ? (
              destinationField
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
          </>
        )}

        {!isInternal && (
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
            value={currentDate}
            onChange={(event) => {
              if (event.target.value) setUserDate(event.target.value);
            }}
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

        <Button type="submit" disabled={pending} className="h-11 w-full">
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
    <section className="rounded-lg border border-border bg-card shadow-kcard p-5">
      {content}
    </section>
  );
}
