/**
 * Pure account balance rules. Postgres owns the real arithmetic
 * (NUMERIC + locks); these helpers only preview results for the UI.
 */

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
