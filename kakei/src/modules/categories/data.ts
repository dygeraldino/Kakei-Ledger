import type { SupabaseClient } from "@supabase/supabase-js";

import type { CategoryKind, CategorySummary } from "@/lib/domain/types";
import {
  categoryInputSchema,
  categoryNameSchema,
  type CategoryInput,
} from "@/lib/schemas/category";
import type { Database } from "@/lib/supabase/database.types";
import { escapeLike } from "@/lib/validation";

type Client = SupabaseClient<Database>;

export type CategoryLookup = {
  id: string;
  name: string;
  kind: CategoryKind;
  archivedAt: string | null;
};

/** Categories plus how many ledger rows already reference each one. */
export async function listCategories(
  client: Client,
  options: { includeArchived?: boolean } = {},
): Promise<CategorySummary[]> {
  let categoriesQuery = client
    .from("categories")
    .select("id, name, kind, created_at, archived_at")
    .order("kind", { ascending: true })
    .order("name", { ascending: true });

  if (!options.includeArchived) {
    categoriesQuery = categoriesQuery.is("archived_at", null);
  }

  const [categories, usage] = await Promise.all([
    categoriesQuery,
    client.from("category_usage").select("category_id, movements"),
  ]);

  if (categories.error) throw categories.error;
  if (usage.error) throw usage.error;

  const usageById = new Map(
    (usage.data ?? []).flatMap((row) =>
      row.category_id ? [[row.category_id, row.movements ?? 0] as const] : [],
    ),
  );

  return (categories.data ?? []).map((category) => ({
    id: category.id,
    name: category.name,
    kind: category.kind as CategoryKind,
    movements: usageById.get(category.id) ?? 0,
    archivedAt: category.archived_at,
  }));
}

/**
 * The unique index is case-insensitive, so the lookup is too. Escaping LIKE
 * wildcards keeps a name such as "100%_fijos" literal.
 */
export async function findCategoryByName(
  client: Client,
  name: string,
): Promise<CategoryLookup | null> {
  const { data, error } = await client
    .from("categories")
    .select("id, name, kind, archived_at")
    .ilike("name", escapeLike(name))
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    id: data.id,
    name: data.name,
    kind: data.kind as CategoryKind,
    archivedAt: data.archived_at,
  };
}

export async function createCategory(client: Client, input: CategoryInput) {
  const parsed = categoryInputSchema.parse(input);

  const { data, error } = await client
    .from("categories")
    .insert({
      name: parsed.name,
      kind: parsed.kind,
    })
    .select("id, name, kind, created_at")
    .single();

  if (error) throw error;
  return data;
}

/** Reusing the name of an archived category restores that same row (and id). */
export async function reactivateCategory(
  client: Client,
  id: string,
  input: CategoryInput,
) {
  const parsed = categoryInputSchema.parse(input);

  const { data, error } = await client
    .from("categories")
    .update({ name: parsed.name, archived_at: null })
    .eq("id", id)
    .select("id, name, kind, created_at")
    .single();

  if (error) throw error;
  return data;
}

export async function renameCategory(
  client: Client,
  id: string,
  name: string,
) {
  const parsed = categoryNameSchema.parse(name);

  const { data, error } = await client
    .from("categories")
    .update({ name: parsed })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function archiveCategory(client: Client, id: string) {
  const { data, error } = await client
    .from("categories")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id)
    .is("archived_at", null)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  return data;
}
