import type { Metadata } from "next";

import { EmptyState } from "@/components/empty-state";
import { AccountCard } from "@/components/finance/account-card";
import { AccountsWorkspace } from "@/components/finance/accounts-workspace";
import { requireUser } from "@/lib/auth";
import { balancesByCurrency } from "@/lib/domain/currency";
import { formatMoney } from "@/lib/domain/money";
import { listAccounts } from "@/modules/accounts/data";

export const metadata: Metadata = {
  title: "Cuentas",
};

export default async function AccountsPage() {
  const { supabase } = await requireUser();
  const accounts = await listAccounts(supabase);
  // One total per currency: adding COP and USD together would be meaningless.
  const groups = balancesByCurrency(accounts);

  return (
    <AccountsWorkspace description="Cada saldo se mueve con los movimientos registrados. Las transferencias mueven dinero entre cuentas de la misma moneda; los cambios de divisas, entre monedas distintas.">
      <div className="space-y-8">
        <section className="flex flex-wrap items-end justify-between gap-6 rounded-xl bg-sidebar px-6 py-5 text-sidebar-foreground">
          <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
            {groups.length === 0 ? (
              <div>
                <p className="text-xs tracking-[0.16em] text-sidebar-foreground/55 uppercase">
                  Saldo en cuentas
                </p>
                <p className="mt-2 font-mono text-3xl leading-none tabular-nums">
                  {formatMoney(0, "COP")}
                </p>
              </div>
            ) : (
              groups.map((group) => (
                <div key={group.currency}>
                  <p className="text-xs tracking-[0.16em] text-sidebar-foreground/55 uppercase">
                    {groups.length === 1 ? "Saldo en cuentas" : "Saldo"} ·{" "}
                    {group.currency}
                  </p>
                  <p className="mt-2 font-mono text-3xl leading-none tabular-nums">
                    {formatMoney(group.total, group.currency)}
                  </p>
                  <p className="mt-1.5 text-[11px] text-sidebar-foreground/55">
                    {group.accounts.length === 1
                      ? "1 cuenta"
                      : `${group.accounts.length} cuentas`}
                  </p>
                </div>
              ))
            )}
          </div>

          <p className="max-w-[16rem] text-xs leading-5 text-sidebar-foreground/55">
            {accounts.length === 0
              ? "Sin cuentas todavía"
              : groups.length === 1
                ? `Todas tus cuentas están en ${groups[0].currency}.`
                : "Cada moneda se muestra por separado; nunca se suman entre sí."}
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
                otherAccounts={accounts.filter(
                  (item) => item.id !== account.id,
                )}
              />
            ))}
          </div>
        )}
      </div>
    </AccountsWorkspace>
  );
}
