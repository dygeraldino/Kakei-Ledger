import type { TransactionType } from "@/lib/domain/types";

export type MovementsHrefInput = {
  type: TransactionType;
  /** Source account: the one money leaves, or the one it comes from. */
  from?: string | null;
  /** Destination account: the one money arrives in. */
  to?: string | null;
};

/**
 * A prefilled /movimientos link. The page reads `tipo`, `desde` and `hacia`, so
 * a link can carry the whole intent of a movement (e.g. "cover this account's
 * negative balance from that one") instead of dropping the user on an empty
 * form to pick the same accounts again.
 */
export function movementsHref(input: MovementsHrefInput): string {
  const params = new URLSearchParams();
  params.set("tipo", input.type);

  if (input.from) params.set("desde", input.from);
  if (input.to) params.set("hacia", input.to);

  return `/movimientos?${params.toString()}`;
}
