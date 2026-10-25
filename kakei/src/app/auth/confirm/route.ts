import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { isConfirmOtpType, safeNextPath } from "@/lib/auth-links";
import { createClient } from "@/lib/supabase/server";

/**
 * Landing page for the confirmation email ("Confirm signup" template).
 *
 * The template links here with the hashed token instead of Supabase's
 * /auth/v1/verify URL, so the token exchange happens on the server and the
 * session lands in cookies. With the default link the tokens arrive in the URL
 * fragment, where the server cannot read them.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");

  if (tokenHash && isConfirmOtpType(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });

    if (!error) {
      redirect(safeNextPath(searchParams.get("next")));
    }
  }

  redirect("/auth/error");
}
