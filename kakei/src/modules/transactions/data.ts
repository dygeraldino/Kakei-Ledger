import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  MonthlySummary,
  SupportedCurrency,
  TransactionRow,
  TransactionTag,
  TransactionType,
} from "@/lib/domain/types";
import { EMPTY_MONTHLY_SUMMARY } from "@/lib/domain/types";
import {
  transactionInputSchema,
  type TransactionInput,
} from "@/lib/schemas/transaction";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

const transactionColumns =
  "id, type, amount, counterpart_amount, occurred_on, note, account_id, counterpart_account_id, category_id";

type TransactionRecord = Pick<
  Database["public"]["Tables"]["transactions"]["Row"],
  | "id"
  | "type"
  | "amount"
  | "counterpart_amount"
  | "occurred_on"
  | "note"
  | "account_id"
  | "counterpart_account_id"
  | "category_id"
>;

function mapTransaction(
  row: TransactionRecord,
  tags: TransactionTag[] = [],
): TransactionRow {
  return {
    id: row.id,
    type: row.type as TransactionType,
    amount: Number(row.amount),
    counterpartAmount:
      row.counterpart_amount != null ? Number(row.counterpart_amount) : null,
    occurredOn: row.occurred_on,
    note: row.note,
    accountId: row.account_id,
    counterpartAccountId: row.counterpart_account_id,
    categoryId: row.category_id,
    tags,
  };
}

/**
 * One extra round trip for links and one for names, instead of embedding a
 * composite-FK relationship. Archived tags are included on purpose: history
 * must keep showing the tag it was recorded with.
 */
async function loadTagsByTransaction(
  client: Client,
  transactionIds: string[],
): Promise<Map<string, TransactionTag[]>> {
  const tagsByTransaction = new Map<string, TransactionTag[]>();
  if (transactionIds.length === 0) return tagsByTransaction;

  const [links, tags] = await Promise.all([
    client
      .from("transaction_tags")
      .select("transaction_id, tag_id")
      .in("transaction_id", transactionIds),
    client.from("tags").select("id, name"),
  ]);

  if (links.error) throw links.error;
  if (tags.error) throw tags.error;

  const tagsById = new Map(
    (tags.data ?? []).map((tag) => [tag.id, { id: tag.id, name: tag.name }]),
  );

  for (const link of links.data ?? []) {
    const tag = tagsById.get(link.tag_id);
    if (!tag) continue;

    const list = tagsByTransaction.get(link.transaction_id) ?? [];
    list.push(tag);
    tagsByTransaction.set(link.transaction_id, list);
  }

  for (const list of tagsByTransaction.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name, "es"));
  }

  return tagsByTransaction;
}

export async function listRecentTransactions(
  client: Client,
  options: { limit?: number; from?: string; to?: string } = {},
): Promise<TransactionRow[]> {
  let query = client
    .from("transactions")
    .select(transactionColumns)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(options.limit ?? 50);

  if (options.from) query = query.gte("occurred_on", options.from);
  if (options.to) query = query.lte("occurred_on", options.to);

  const { data, error } = await query;
  if (error) throw error;

  const rows = data ?? [];
  const tagsByTransaction = await loadTagsByTransaction(
    client,
    rows.map((row) => row.id),
  );

  return rows.map((row) =>
    mapTransaction(row, tagsByTransaction.get(row.id) ?? []),
  );
}

export type TransactionPageFilters = {
  from: string;
  to: string;
  type: Exclude<TransactionType, "transfer" | "exchange">;
  /** A category id, null for "without category", or "none" as the URL hint. */
  categoryId: string | null | "none";
  accountId?: string;
  /**
   * Restricts the detail to a set of accounts when no single account is
   * chosen. /metricas uses it to keep the drill inside one currency, so the
   * detail list can never show rows the aggregates left out.
   */
  accountIds?: string[];
  page?: number;
  pageSize?: number;
};

export type TransactionPage = {
  rows: TransactionRow[];
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
};

/**
 * Paginated detail behind a metric drill. It repeats the aggregate's date,
 * type, category and account filters, so the detail list and the category
 * total describe the same rows. The count query clamps a stale ?page= before
 * fetching, instead of returning an empty page after the last one.
 */
export async function listTransactionPage(
  client: Client,
  filters: TransactionPageFilters,
): Promise<TransactionPage> {
  const pageSize = Math.max(1, Math.min(filters.pageSize ?? 20, 100));

  // No account in that currency means no rows; skip the query entirely.
  if (
    !filters.accountId &&
    filters.accountIds !== undefined &&
    filters.accountIds.length === 0
  ) {
    return { rows: [], page: 1, pageCount: 1, total: 0, pageSize };
  }

  let countQuery = client
    .from("transactions")
    .select("id", { count: "exact", head: true })
    .gte("occurred_on", filters.from)
    .lte("occurred_on", filters.to)
    .eq("type", filters.type);

  if (filters.categoryId === "none") {
    countQuery = countQuery.is("category_id", null);
  } else if (filters.categoryId) {
    countQuery = countQuery.eq("category_id", filters.categoryId);
  }

  if (filters.accountId) {
    countQuery = countQuery.eq("account_id", filters.accountId);
  } else if (filters.accountIds) {
    countQuery = countQuery.in("account_id", filters.accountIds);
  }

  const { count, error: countError } = await countQuery;
  if (countError) throw countError;

  const total = count ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, filters.page ?? 1), pageCount);

  if (total === 0) {
    return { rows: [], page: 1, pageCount: 1, total: 0, pageSize };
  }

  let query = client
    .from("transactions")
    .select(transactionColumns)
    .gte("occurred_on", filters.from)
    .lte("occurred_on", filters.to)
    .eq("type", filters.type)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (filters.categoryId === "none") {
    query = query.is("category_id", null);
  } else if (filters.categoryId) {
    query = query.eq("category_id", filters.categoryId);
  }

  if (filters.accountId) {
    query = query.eq("account_id", filters.accountId);
  } else if (filters.accountIds) {
    query = query.in("account_id", filters.accountIds);
  }

  const offset = (page - 1) * pageSize;
  const { data, error } = await query.range(offset, offset + pageSize - 1);
  if (error) throw error;

  const rows = data ?? [];
  const tagsByTransaction = await loadTagsByTransaction(
    client,
    rows.map((row) => row.id),
  );

  return {
    rows: rows.map((row) =>
      mapTransaction(row, tagsByTransaction.get(row.id) ?? []),
    ),
    page,
    pageCount,
    total,
    pageSize,
  };
}

/**
 * monthly_summaries holds one row per owner, month AND currency, so the month
 * alone is ambiguous: asking for it without a currency would return several
 * rows. The currency is required on purpose.
 */
export async function getMonthlySummary(
  client: Client,
  month: string,
  currency: string,
): Promise<MonthlySummary> {
  const { data, error } = await client
    .from("monthly_summaries")
    .select("income, expenses, donations, movements, currency")
    .eq("month", month)
    .eq("currency", currency)
    .maybeSingle();

  if (error) throw error;
  if (!data) return { ...EMPTY_MONTHLY_SUMMARY, currency: currency as SupportedCurrency };

  return {
    income: Number(data.income ?? 0),
    expenses: Number(data.expenses ?? 0),
    donations: Number(data.donations ?? 0),
    movements: Number(data.movements ?? 0),
    currency: (data.currency ?? "COP") as SupportedCurrency,
  };
}

/**
 * The validated decimal string travels to Postgres untouched: PostgREST casts
 * it into NUMERIC(16,2), so no binary float ever rounds the amount (Number()
 * only round-trips exactly below ~15 significant digits). The RPC inserts the
 * movement and its tag links as one unit of work.
 */
export async function createTransaction(
  client: Client,
  input: TransactionInput,
) {
  const parsed = transactionInputSchema.parse(input);
  const isInternal = parsed.type === "transfer" || parsed.type === "exchange";
  const counterpartAmount =
    parsed.type === "exchange" ? parsed.counterpartAmount : undefined;

  const { data, error } = await client.rpc("create_transaction_with_tags", {
    p_type: parsed.type,
    p_amount: parsed.amount,
    p_account_id: parsed.accountId,
    p_counterpart_account_id: isInternal
      ? parsed.counterpartAccountId
      : undefined,
    p_category_id: isInternal ? undefined : (parsed.categoryId ?? undefined),
    p_occurred_on: parsed.occurredOn,
    p_note: parsed.note ?? undefined,
    p_tag_ids: isInternal ? [] : parsed.tagIds,
    p_counterpart_amount: counterpartAmount,
  });

  if (error) throw error;
  return mapTransaction(data);
}

/**
 * Replaces the movement and its tag links atomically. Unchecked tags are
 * removed, new ones are linked, and kept links are left untouched so an
 * archived tag already attached to history stays valid.
 */
export async function updateTransaction(
  client: Client,
  transactionId: string,
  input: TransactionInput,
) {
  const parsed = transactionInputSchema.parse(input);
  const isInternal = parsed.type === "transfer" || parsed.type === "exchange";
  const counterpartAmount =
    parsed.type === "exchange" ? parsed.counterpartAmount : undefined;

  const { data, error } = await client.rpc("update_transaction_with_tags", {
    p_transaction_id: transactionId,
    p_type: parsed.type,
    p_amount: parsed.amount,
    p_account_id: parsed.accountId,
    p_counterpart_account_id: isInternal
      ? parsed.counterpartAccountId
      : undefined,
    p_category_id: isInternal ? undefined : (parsed.categoryId ?? undefined),
    p_occurred_on: parsed.occurredOn,
    p_note: parsed.note ?? undefined,
    p_tag_ids: isInternal ? [] : parsed.tagIds,
    p_counterpart_amount: counterpartAmount,
  });

  if (error) throw error;
  return mapTransaction(data);
}

/**
 * Hard delete. Because balances are derived, the row stops contributing and
 * every affected account is corrected on the next read. The database rejects
 * deleting a movement that belongs to a closed account.
 */
export async function deleteTransaction(
  client: Client,
  transactionId: string,
) {
  const { data, error } = await client.rpc("delete_transaction", {
    p_transaction_id: transactionId,
  });

  if (error) throw error;
  return mapTransaction(data);
}
