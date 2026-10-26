import {
  Banknote,
  Landmark,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { CloseAccountDialog } from "@/components/finance/close-account-dialog";
import { EditAccountDialog } from "@/components/finance/edit-account-dialog";
import type { ClosingAction } from "@/lib/domain/accounts";
import { accountKindLabels } from "@/lib/domain/labels";
import { formatMoney } from "@/lib/domain/money";
import type { AccountBalance, AccountKind } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

const kindMeta: Record<
  AccountKind,
  { icon: LucideIcon; className: string }
> = {
  bank: { icon: Landmark, className: "bg-primary/10 text-primary" },
  cash: { icon: Banknote, className: "bg-income/10 text-income" },
  wallet: { icon: Wallet, className: "bg-donation/10 text-donation" },
};

const kindDot: Record<AccountKind, string> = {
  bank: "bg-primary",
  cash: "bg-income",
  wallet: "bg-donation",
};

export function AccountCard({
  account,
  closing,
}: {
  account: AccountBalance;
  /** Resolved on the server: how this account's balance can reach zero. */
  closing: ClosingAction;
}) {
  const meta = kindMeta[account.kind];
  const Icon = meta.icon;

  return (
    <article className="rounded-lg border border-border bg-card p-5 shadow-kcard">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-md",
              meta.className,
            )}
            aria-hidden="true"
          >
            <Icon className="size-4" strokeWidth={1.8} />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-[14.5px] font-semibold text-foreground">
              {account.name}
            </h2>
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              {accountKindLabels[account.kind]}
            </p>
          </div>
        </div>

        <div className="shrink-0 text-right">
          <p
            className={cn(
              "font-mono text-[22px] leading-none tabular-nums",
              account.balance < 0 ? "text-expense" : "text-foreground",
            )}
          >
            {formatMoney(account.balance, account.currency)}
          </p>
          <p className="mt-1.5 font-mono text-[10.5px] tracking-[0.08em] text-muted-foreground uppercase">
            {account.currency}
          </p>
        </div>
      </div>

      <div
        className={cn(
          "mt-5 flex items-end gap-3 border-t border-border/70 pt-3",
          account.notes ? "justify-between" : "justify-end",
        )}
      >
        {account.notes && (
          <p className="min-w-0 flex-1 text-[11.5px] leading-5 text-muted-foreground">
            {account.notes}
          </p>
        )}
        <div className="flex shrink-0 items-center gap-1">
          <EditAccountDialog account={account} />
          <CloseAccountDialog account={account} closing={closing} />
        </div>
      </div>
    </article>
  );
}

export function AccountLine({ account }: { account: AccountBalance }) {
  return (
    <li className="flex items-center justify-between gap-4 border-t border-border py-3 first:border-t-0">
      <div className="min-w-0">
        <p className="flex items-center gap-2 truncate text-[13.5px] text-foreground">
          <span
            className={cn(
              "size-1.5 shrink-0 rounded-full",
              kindDot[account.kind],
            )}
            aria-hidden="true"
          />
          <span className="truncate">{account.name}</span>
        </p>
        <p className="mt-0.5 pl-3.5 text-[11px] text-muted-foreground">
          {accountKindLabels[account.kind]} · {account.currency}
        </p>
      </div>
      <span className="shrink-0 font-mono text-[13.5px] tabular-nums text-foreground">
        {formatMoney(account.balance, account.currency)}
      </span>
    </li>
  );
}
