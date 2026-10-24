/**
 * Pure account balance rules. Postgres owns the real arithmetic
 * (NUMERIC + locks); these helpers only preview results for the UI.
 */

import { movementsHref } from "@/lib/movements-url";
import type { AccountBalance, SupportedCurrency } from "@/lib/domain/types";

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
 * Which account can take the money this one has left, which is what has to
 * happen before Postgres lets it close (`archive_account` requires a balance of
 * exactly zero).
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

export type ClosingAction =
  | { kind: "none" }
  | {
      kind: "transfer" | "exchange";
      direction: "out" | "in";
      targetCurrency: SupportedCurrency;
      href: string;
    };

/**
 * The one movement that can take an account to zero. A positive balance has to
 * leave; a negative one has to be covered, so the direction follows the sign
 * and the prefilled link swaps source and destination. Small on purpose: the
 * page computes it on the server and sends the client only this instead of
 * every other account.
 */
export function closingAction(
  account: AccountBalance,
  otherAccounts: AccountBalance[],
): ClosingAction {
  const move = closingMove(account, otherAccounts);
  if (move.kind === "none") {
    return { kind: "none" };
  }

  const direction = account.balance < 0 ? "in" : "out";
  const source = direction === "out" ? account : move.target;
  const destination = direction === "out" ? move.target : account;

  return {
    kind: move.kind,
    direction,
    targetCurrency: move.target.currency,
    href: movementsHref({
      type: move.kind,
      from: source.id,
      to: destination.id,
    }),
  };
}
