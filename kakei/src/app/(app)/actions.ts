"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";

/**
 * Manual invalidation for the five-minute client router cache (staleTimes).
 * Every write already revalidates the affected paths, but data created
 * outside this session — or a page the user suspects is stale — needs an
 * explicit way to force a fresh render. The layout-level path covers every
 * route under the authenticated group; the active route re-renders in the
 * same response and the rest are re-fetched on their next navigation.
 */
export async function refreshAppDataAction(): Promise<void> {
  await requireUser();
  revalidatePath("/", "layout");
}
