import type { Metadata } from "next";

import { EmptyState } from "@/components/empty-state";
import { TransactionActionsProvider } from "@/components/finance/transaction-actions";
import { TransactionForm } from "@/components/finance/transaction-form";
import { TransactionGroupList } from "@/components/finance/transaction-list";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth";
import { todayInBogota } from "@/lib/domain/dates";
import { describeTransactions } from "@/lib/domain/transactions";
import type { TransactionType } from "@/lib/domain/types";
import { listAccounts } from "@/modules/accounts/data";
import { listCategories } from "@/modules/categories/data";
import { listTags } from "@/modules/tags/data";
import { listRecentTransactions } from "@/modules/transactions/data";

export const metadata: Metadata = {
  title: "Movimientos",
};

const LEDGER_LIMIT = 100;

export default async function MovementsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { supabase } = await requireUser();
  const today = todayInBogota();
  const params = await searchParams;

  const [allAccounts, allCategories, tags, rows] = await Promise.all([
    listAccounts(supabase, { includeArchived: true }),
    listCategories(supabase, { includeArchived: true }),
    listTags(supabase),
    listRecentTransactions(supabase, { limit: LEDGER_LIMIT }),
  ]);

  const accounts = allAccounts.filter((account) => !account.archivedAt);
  const categories = allCategories.filter(
    (category) => !category.archivedAt,
  );
  const transactions = describeTransactions(rows, allAccounts, allCategories);

  const initialType: TransactionType =
    params.tipo === "transfer" || params.tipo === "exchange"
      ? params.tipo
      : "expense";
  const requestedAccount = typeof params.desde === "string" ? params.desde : "";
  const initialAccountId = accounts.some(
    (account) => account.id === requestedAccount,
  )
    ? requestedAccount
    : undefined;

  // The closing dialog deep-links both sides of the movement it proposes.
  const requestedCounterpart = typeof params.hacia === "string" ? params.hacia : "";
  const initialCounterpartAccountId =
    requestedCounterpart !== requestedAccount &&
    accounts.some((account) => account.id === requestedCounterpart)
      ? requestedCounterpart
      : undefined;

  const countLabel =
    rows.length === 1 ? "1 movimiento" : `${rows.length} movimientos`;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Movimientos"
        description="Registra lo que entra y lo que sale. El saldo de la cuenta se actualiza en el acto."
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <section className="order-2 space-y-5 lg:order-1">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-[15px] font-semibold text-foreground">El libro</h2>
            <p className="text-[11.5px] text-muted-foreground">
              {rows.length === 0
                ? "Sin registros"
                : rows.length === LEDGER_LIMIT
                  ? `Últimos ${countLabel}`
                  : countLabel}
            </p>
          </div>

          {transactions.length > 0 ? (
            <TransactionActionsProvider
              options={{
                accounts: allAccounts,
                categories: allCategories,
                tags,
              }}
            >
              <TransactionGroupList transactions={transactions} showActions />
            </TransactionActionsProvider>
          ) : (
            <EmptyState
              title={
                accounts.length === 0
                  ? "Primero abre una cuenta"
                  : "Todavía no hay movimientos"
              }
              description={
                accounts.length === 0
                  ? "El libro necesita una cuenta para saber dónde vive el dinero. Crea una y vuelve a esta página."
                  : "Usa el formulario para registrar el primer gasto o ingreso. Aparecerá aquí agrupado por fecha."
              }
            />
          )}
        </section>

        <div
          id="nuevo-movimiento"
          className="order-1 lg:order-2 lg:sticky lg:top-8 lg:max-h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:rounded-lg"
        >
          <TransactionForm
            accounts={accounts}
            categories={categories}
            tags={tags}
            today={today}
            initialType={initialType}
            initialAccountId={initialAccountId}
            initialCounterpartAccountId={initialCounterpartAccountId}
          />
        </div>
      </div>
    </div>
  );
}
