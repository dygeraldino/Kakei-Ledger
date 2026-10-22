import type { SupabaseClient } from "@supabase/supabase-js";

import type { TagSummary } from "@/lib/domain/types";
import { tagNameSchema } from "@/lib/schemas/tag";
import type { Database } from "@/lib/supabase/database.types";
import { escapeLike } from "@/lib/validation";

type Client = SupabaseClient<Database>;

export type TagLookup = {
  id: string;
  name: string;
  archivedAt: string | null;
};

/** Tags plus how many movements already reference each one. */
export async function listTags(
  client: Client,
  options: { includeArchived?: boolean } = {},
): Promise<TagSummary[]> {
  let tagsQuery = client
    .from("tags")
    .select("id, name, archived_at")
    .order("name", { ascending: true });

  if (!options.includeArchived) {
    tagsQuery = tagsQuery.is("archived_at", null);
  }

  const [tags, usage] = await Promise.all([
    tagsQuery,
    client.from("tag_usage").select("tag_id, movements"),
  ]);

  if (tags.error) throw tags.error;
  if (usage.error) throw usage.error;

  const usageById = new Map(
    (usage.data ?? []).flatMap((row) =>
      row.tag_id ? [[row.tag_id, row.movements ?? 0] as const] : [],
    ),
  );

  return (tags.data ?? []).map((tag) => ({
    id: tag.id,
    name: tag.name,
    movements: usageById.get(tag.id) ?? 0,
    archivedAt: tag.archived_at,
  }));
}

export async function findTagByName(
  client: Client,
  name: string,
): Promise<TagLookup | null> {
  const { data, error } = await client
    .from("tags")
    .select("id, name, archived_at")
    .ilike("name", escapeLike(name))
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    id: data.id,
    name: data.name,
    archivedAt: data.archived_at,
  };
}

export async function createTag(
  client: Client,
  name: string,
): Promise<TagLookup> {
  const parsed = tagNameSchema.parse(name);

  const { data, error } = await client
    .from("tags")
    .insert({ name: parsed })
    .select("id, name, archived_at")
    .single();

  if (error) throw error;

  return { id: data.id, name: data.name, archivedAt: data.archived_at };
}

export async function reactivateTag(
  client: Client,
  id: string,
  name: string,
): Promise<TagLookup> {
  const parsed = tagNameSchema.parse(name);

  const { data, error } = await client
    .from("tags")
    .update({ name: parsed, archived_at: null })
    .eq("id", id)
    .select("id, name, archived_at")
    .single();

  if (error) throw error;

  return { id: data.id, name: data.name, archivedAt: data.archived_at };
}

/**
 * Idempotent: returns the active tag, restores an archived one with the same
 * name, or creates a new one. Used when a tag is created from the ledger form.
 */
export async function ensureTag(
  client: Client,
  name: string,
): Promise<TagLookup> {
  const parsed = tagNameSchema.parse(name);
  const existing = await findTagByName(client, parsed);

  if (!existing) return createTag(client, parsed);
  if (!existing.archivedAt) return existing;
  return reactivateTag(client, existing.id, parsed);
}

export async function renameTag(client: Client, id: string, name: string) {
  const parsed = tagNameSchema.parse(name);

  const { data, error } = await client
    .from("tags")
    .update({ name: parsed })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function archiveTag(client: Client, id: string) {
  const { data, error } = await client
    .from("tags")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id)
    .is("archived_at", null)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  return data;
}
