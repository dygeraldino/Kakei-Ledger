import type { Metadata } from "next";

import { EmptyState } from "@/components/empty-state";
import { AccountCard } from "@/components/finance/account-card";
import { AccountsWorkspace } from "@/components/finance/accounts-workspace";
import { requireUser } from "@/lib/auth";
import { formatCop } from "@/lib/domain/money";
import { listAccounts } from "@/modules/accounts/data";

export const metadata: Metadata = {
  title: "Cuentas",
};

export default async function AccountsPage() {
  const { supabase } = await requireUser();
  const accounts = await listAccounts(supabase);
  const totalBalance = accounts.reduce(
    (total, account) => total + account.balance,
    0,
  );

  return (
    <AccountsWorkspace description="Cada saldo se mueve con los movimientos registrados. Las transferencias mueven dinero entre tus propias cuentas.">
      <div className="space-y-8">
        <section className="flex flex-wrap items-end justify-between gap-6 rounded-xl bg-sidebar px-6 py-5 text-sidebar-foreground">
          <div>
            <p className="text-xs tracking-[0.16em] text-sidebar-foreground/55 uppercase">
              Saldo en cuentas
            </p>
            <p className="mt-2 font-mono text-3xl leading-none tabular-nums">
              {formatCop(totalBalance)}
            </p>
          </div>
          <p className="text-xs text-sidebar-foreground/55">
            {accounts.length === 0
              ? "Sin cuentas todavía"
              : accounts.length === 1
                ? "1 cuenta · COP"
                : `${accounts.length} cuentas · COP`}
          </p>
        </section>

        {accounts.length === 0 ? (
          <EmptyState
            title="Tu libro todavía no tiene cuentas"
            description="Usa «Nueva cuenta» para abrir la primera. Puede ser un banco, el efectivo que llevas contigo o una billetera digital."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {accounts.map((account) => (
              <AccountCard
                key={account.id}
                account={account}
                hasOtherAccount={accounts.length > 1}
              />
            ))}
          </div>
        )}
      </div>
    </AccountsWorkspace>
  );
}
