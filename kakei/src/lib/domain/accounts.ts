/**
 * Pure account balance rules. Postgres owns the real arithmetic
 * (NUMERIC + locks); these helpers only preview results for the UI.
 */

import type { AccountBalance } from "@/lib/domain/types";

/**
 * What the opening balance becomes after the user states the account's
 * current balance in the edit dialog: newCurrent absorbs the correction, so
 * the opening moves by the difference against today's balance. Display only;
 * update_account recomputes it under a row lock in Postgres.
 */
export function impliedOpening(
  newCurrent: number,
  currentBalance: number,
  openingBalance: number,
): number {
  const delta = Math.round((currentBalance - openingBalance) * 100) / 100;
  const opening = newCurrent - delta;
  return Math.round(opening * 100) / 100;
}

export type ClosingMove =
  | { kind: "transfer"; target: AccountBalance }
  | { kind: "exchange"; target: AccountBalance }
  | { kind: "none" };

/**
 * How the money left in an account can reach another account, which is what
 * has to happen before Postgres lets it close (`archive_account` requires a
 * balance of exactly zero).
 *
 * A transfer only moves money inside one currency, so a peer in the same
 * currency wins. When the account's currency is the only one the user holds —
 * a EUR account and nothing else in EUR — an exchange is the only way left;
 * suggesting a transfer there sends the user to a form whose destination list
 * is necessarily empty.
 */
export function closingMove(
  account: AccountBalance,
  otherAccounts: AccountBalance[],
): ClosingMove {
  const peers = otherAccounts.filter(
    (item) => item.id !== account.id && item.archivedAt === null,
  );

  const sameCurrency = peers.find(
    (item) => item.currency === account.currency,
  );
  if (sameCurrency) {
    return { kind: "transfer", target: sameCurrency };
  }

  const crossCurrency = peers.find(
    (item) => item.currency !== account.currency,
  );
  if (crossCurrency) {
    return { kind: "exchange", target: crossCurrency };
  }

  return { kind: "none" };
}
