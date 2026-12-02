import type { Metadata } from "next";

import { EmptyState } from "@/components/empty-state";
import { AccountCard } from "@/components/finance/account-card";
import { AccountsWorkspace } from "@/components/finance/accounts-workspace";
import { CurrencyNote } from "@/components/finance/currency-note";
import { requireUser } from "@/lib/auth";
import { closingAction } from "@/lib/domain/accounts";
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
  // The "?" (CurrencyNote) explains that only once a second currency exists.
  const groups = balancesByCurrency(accounts);

  return (
    <AccountsWorkspace description="Cada saldo se mueve con los movimientos registrados. Las transferencias mueven dinero entre cuentas de la misma moneda; los cambios de divisas, entre monedas distintas.">
      <div className="space-y-8">
        <section className="relative rounded-xl bg-sidebar px-6 py-6 text-sidebar-foreground sm:px-8 sm:py-7">
          <div className="flex flex-wrap items-end gap-x-10 gap-y-5">
            {groups.length === 0 ? (
              <div>
                <p className="text-[11px] font-medium tracking-[0.18em] text-sidebar-foreground/80 uppercase">
                  Saldo en cuentas
                </p>
                <p className="mt-2.5 font-mono text-[2rem] leading-none tracking-[-0.03em] tabular-nums text-sidebar-primary sm:text-[2.35rem]">
                  {formatMoney(0, "COP")}
                </p>
              </div>
            ) : (
              <>
                {groups.map((group) => (
                  <div key={group.currency}>
                    <p className="text-[11px] font-medium tracking-[0.18em] text-sidebar-foreground/80 uppercase">
                      {groups.length === 1 ? "Saldo en cuentas" : "Saldo"} ·{" "}
                      {group.currency}
                    </p>
                    <p className="mt-2.5 font-mono text-[2rem] leading-none tracking-[-0.03em] tabular-nums text-sidebar-primary sm:text-[2.35rem]">
                      {formatMoney(group.total, group.currency)}
                    </p>
                    <p className="mt-2 text-[11px] text-sidebar-foreground/85">
                      {group.accounts.length === 1
                        ? "1 cuenta"
                        : `${group.accounts.length} cuentas`}
                    </p>
                  </div>
                ))}
                {groups.length > 1 && (
                  <CurrencyNote label="Por qué hay un total por moneda">
                    Los saldos se agrupan por moneda y cada una muestra su
                    propio total. Sumar monedas distintas no daría una cifra
                    con sentido, así que no existe un total combinado.
                  </CurrencyNote>
                )}
              </>
            )}
          </div>
        </section>

        {accounts.length === 0 ? (
          <EmptyState
            title="Tu libro todavía no tiene cuentas"
            description="Usa «Nueva cuenta» para abrir la primera. Puede ser un banco, el efectivo que llevas contigo o una billetera digital."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {accounts.map((account) => (
              <AccountCard
                key={account.id}
                account={account}
                closing={closingAction(account, accounts)}
              />
            ))}
          </div>
        )}
      </div>
    </AccountsWorkspace>
  );
}
