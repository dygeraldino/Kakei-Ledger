import type { SupabaseClient } from "@supabase/supabase-js";

import { accountInputSchema, type AccountInput } from "@/lib/schemas/account";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

/** Accounts with their derived balance, ready for the dashboard. */
export async function listAccountBalances(client: Client) {
  const { data, error } = await client
    .from("account_balances")
    .select("account_id, name, kind, currency, balance")
    .order("name", { ascending: true });

  if (error) throw error;
  return data;
}

export async function createAccount(client: Client, input: AccountInput) {
  const parsed = accountInputSchema.parse(input);

  const { data, error } = await client
    .from("accounts")
    .insert({
      name: parsed.name,
      kind: parsed.kind,
      notes: parsed.notes ?? null,
    })
    .select("id, name, kind, currency, notes, created_at")
    .single();

  if (error) throw error;
  return data;
}
