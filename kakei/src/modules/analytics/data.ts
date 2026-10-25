import type { SupabaseClient } from "@supabase/supabase-js";

import type { PeriodAnalytics } from "@/lib/domain/metrics";
import type { Bucket } from "@/lib/domain/periods";
import {
  analyticsResponseSchema,
  mapAnalyticsResponse,
} from "@/lib/schemas/metrics";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;
type AnalyticsArgs =
  Database["public"]["Functions"]["get_period_analytics"]["Args"];

export type AnalyticsQuery = {
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  bucket: Bucket;
  accountId?: string;
  /** The aggregates are always computed for exactly one currency. */
  currency: string;
  drill?: {
    categoryId: string | null;
    uncategorized: boolean;
  };
};

/**
 * One RPC call carries the totals, the zero-filled series, the category rows
 * and (when drilling) the category series. The browser never aggregates the
 * ledger, so the KPI, the chart and the table cannot disagree.
 */
export async function getPeriodAnalytics(
  client: Client,
  query: AnalyticsQuery,
): Promise<PeriodAnalytics> {
  const args: AnalyticsArgs = {
    p_from: query.from,
    p_to: query.to,
    p_prev_from: query.previousFrom,
    p_prev_to: query.previousTo,
    p_bucket: query.bucket,
    p_currency: query.currency,
  };

  if (query.accountId) {
    args.p_account_id = query.accountId;
  }

  if (query.drill?.uncategorized) {
    args.p_uncategorized = true;
  } else if (query.drill?.categoryId) {
    args.p_category_id = query.drill.categoryId;
  }

  const { data, error } = await client.rpc("get_period_analytics", args);
  if (error) throw error;

  return mapAnalyticsResponse(analyticsResponseSchema.parse(data));
}
