import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { syncMetaSpend } from "@/lib/meta/sync";
import { createAdminClient } from "@/lib/supabase/admin";

function isAuthorized(header: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(header ?? "");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/**
 * Daily Meta spend sync. Vercel Cron calls it with `Authorization: Bearer $CRON_SECRET`;
 * any other scheduler can do the same.
 */
export async function GET(request: Request) {
  const { CRON_SECRET } = serverEnv();
  if (!CRON_SECRET || !isAuthorized(request.headers.get("authorization"), CRON_SECRET)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const results = await syncMetaSpend(createAdminClient());
  const failed = results.filter((r) => "error" in r).length;
  // 500 when any client failed, so the scheduler's run history shows it.
  return Response.json({ results }, { status: failed ? 500 : 200 });
}
