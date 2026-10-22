import type { SupabaseClient } from "@supabase/supabase-js";

import {
  categoryInputSchema,
  type CategoryInput,
} from "@/lib/schemas/category";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

export async function listCategories(client: Client) {
  const { data, error } = await client
    .from("categories")
    .select("id, name, kind, created_at")
    .order("kind", { ascending: true })
    .order("name", { ascending: true });

  if (error) throw error;
  return data;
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
