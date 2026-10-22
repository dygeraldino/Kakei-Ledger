import type { SupabaseClient } from "@supabase/supabase-js";

import {
  transactionInputSchema,
  type TransactionInput,
} from "@/lib/schemas/transaction";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

const transactionColumns =
  "id, type, amount, occurred_on, note, account_id, counterpart_account_id, category_id, created_at";

export async function listRecentTransactions(
  client: Client,
  options: { limit?: number } = {},
) {
  const { data, error } = await client
    .from("transactions")
    .select(transactionColumns)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(options.limit ?? 50);

  if (error) throw error;
  return data;
}

export async function createTransaction(
  client: Client,
  input: TransactionInput,
) {
  const parsed = transactionInputSchema.parse(input);

  const row: Database["public"]["Tables"]["transactions"]["Insert"] = {
    type: parsed.type,
    // The schema caps amounts at 12 integer digits, so Number() is exact.
    amount: Number(parsed.amount),
    account_id: parsed.accountId,
    occurred_on: parsed.occurredOn,
    note: parsed.note ?? null,
    category_id: "categoryId" in parsed ? (parsed.categoryId ?? null) : null,
    counterpart_account_id:
      parsed.type === "transfer" ? parsed.counterpartAccountId : null,
  };

  const { data, error } = await client
    .from("transactions")
    .insert(row)
    .select(transactionColumns)
    .single();

  if (error) throw error;
  return data;
}
