import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { log } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";

const OTP_TYPES: EmailOtpType[] = [
  "invite",
  "recovery",
  "email",
  "magiclink",
  "signup",
  "email_change",
];

/** A same-origin path from `next`, or the dashboard. Never redirects off-site. */
export function safeNext(next: string | null, origin: string): string {
  const target = next ? URL.parse(next, origin) : null;
  if (!target || target.origin !== origin) return "/dashboard";
  return `${target.pathname}${target.search}`;
}

/**
 * Landing point for emailed links (invites). Verifies the one-time token on the server
 * so the session is set as cookies, then continues to `next`.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = OTP_TYPES.find((t) => t === searchParams.get("type"));

  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error)
      return NextResponse.redirect(new URL(safeNext(searchParams.get("next"), origin), origin));
    log.warn("email link rejected", { type, code: error.code });
  }

  return NextResponse.redirect(new URL("/login?link=expired", origin));
}
