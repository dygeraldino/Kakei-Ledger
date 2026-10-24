import type { SupabaseClient } from "@supabase/supabase-js";

import type { AccountBalance, AccountKind, SupportedCurrency } from "@/lib/domain/types";
import {
  accountEditSchema,
  accountInputSchema,
  type AccountEdit,
  type AccountInput,
} from "@/lib/schemas/account";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

/**
 * Accounts with their derived balance and notes. The balance view carries the
 * amount; the accounts table carries the optional notes edited by the user.
 *
 * Archived accounts are excluded by default. Pass includeArchived when the
 * caller also needs to name old movements (the dashboard and the ledger).
 */
export async function listAccounts(
  client: Client,
  options: { includeArchived?: boolean } = {},
): Promise<AccountBalance[]> {
  let balancesQuery = client
    .from("account_balances")
    .select(
      "account_id, name, kind, currency, balance, opening_balance, archived_at",
    )
    .order("name", { ascending: true });

  let accountsQuery = client.from("accounts").select("id, notes");

  if (!options.includeArchived) {
    balancesQuery = balancesQuery.is("archived_at", null);
    accountsQuery = accountsQuery.is("archived_at", null);
  }

  const [balances, accounts] = await Promise.all([
    balancesQuery,
    accountsQuery,
  ]);

  if (balances.error) throw balances.error;
  if (accounts.error) throw accounts.error;

  const notesById = new Map(
    (accounts.data ?? []).map((account) => [account.id, account.notes]),
  );

  return (balances.data ?? []).flatMap((row) => {
    if (!row.account_id || !row.name || !row.kind) return [];

    return [
      {
        id: row.account_id,
        name: row.name,
        kind: row.kind as AccountKind,
        currency: (row.currency ?? "COP") as SupportedCurrency,
        balance: Number(row.balance ?? 0),
        openingBalance: Number(row.opening_balance ?? 0),
        notes: notesById.get(row.account_id) ?? null,
        archivedAt: row.archived_at,
      },
    ];
  });
}

/**
 * Opens an account, optionally funded: the opening balance is a fixed
 * attribute of the account, never a movement. The RPC casts the validated
 * decimal string into NUMERIC exactly like create_transaction_with_tags.
 */
export async function createAccount(client: Client, input: AccountInput) {
  const parsed = accountInputSchema.parse(input);

  const { data, error } = await client.rpc("create_account", {
    p_name: parsed.name,
    p_kind: parsed.kind,
    p_notes: parsed.notes ?? undefined,
    p_opening_balance: parsed.openingBalance ?? undefined,
    p_currency: parsed.currency ?? "COP",
  });

  if (error) throw error;
  return data;
}

/**
 * Saves an account edit in one atomic call: name, notes and — when the user
 * states how much is in the account today — the recorrected opening balance.
 * The Postgres function takes the row lock, recounts the movements fresh and
 * stores opening = current - movements.
 */
export async function updateAccount(client: Client, input: AccountEdit) {
  const parsed = accountEditSchema.parse(input);

  const { error } = await client.rpc("update_account", {
    p_account_id: parsed.accountId,
    p_name: parsed.name,
    p_notes: parsed.notes ?? undefined,
    p_current_balance: parsed.currentBalance,
  });

  if (error) throw error;
}

/**
 * Closes an account. The Postgres function refuses to archive an account whose
 * derived balance is not exactly zero, so the ledger never loses money.
 */
export async function archiveAccount(client: Client, accountId: string) {
  const { error } = await client.rpc("archive_account", {
    p_account_id: accountId,
  });

  if (error) throw error;
}
