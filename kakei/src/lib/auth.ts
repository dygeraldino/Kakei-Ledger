import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

/**
 * One Supabase client and one verified identity per request. `getClaims()`
 * verifies the JWT signature (locally when the project uses asymmetric keys)
 * instead of trusting the cookie's contents.
 */
const getSession = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims?.sub) {
    return {
      supabase,
      userId: null as string | null,
      email: null as string | null,
    };
  }

  return {
    supabase,
    userId: data.claims.sub,
    email:
      typeof data.claims.email === "string" ? data.claims.email : null,
  };
});

export async function getCurrentSession() {
  return getSession();
}

/**
 * Guard for pages and Server Actions. Middleware/proxy only refreshes the
 * session; authorization is enforced here and again by RLS in Postgres.
 */
export async function requireUser() {
  const session = await getSession();
  if (!session.userId) redirect("/login");
  return session;
}
