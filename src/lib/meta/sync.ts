import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { log } from "@/lib/log";
import { fetchDailyAdInsights } from "./insights";

/** Meta revises recent numbers for a few days, so every run re-fetches this many days. */
export const SYNC_WINDOW_DAYS = 7;

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

/** The trailing window ending yesterday (UTC); today's numbers are still moving. */
export function syncWindow(now = new Date(), days = SYNC_WINDOW_DAYS) {
  const until = new Date(now);
  until.setUTCDate(until.getUTCDate() - 1);
  const since = new Date(until);
  since.setUTCDate(since.getUTCDate() - (days - 1));
  return { since: isoDate(since), until: isoDate(until) };
}

export type SyncResult = { clientId: string; rows: number } | { clientId: string; error: string };

/**
 * Syncs every client with a Meta ad account and access token. One client's failure is
 * logged and reported without stopping the others. Rows are upserted on
 * (client, ad, date), so reruns overwrite with Meta's latest numbers.
 */
export async function syncMetaSpend(
  db: SupabaseClient<Database>,
  {
    now = new Date(),
    fetch: fetchFn = fetch,
    baseUrl,
  }: { now?: Date; fetch?: typeof fetch; baseUrl?: string } = {},
): Promise<SyncResult[]> {
  const { data: clients, error } = await db
    .from("clients")
    .select("id, meta_ad_account_id, client_secrets(meta_access_token)")
    .not("meta_ad_account_id", "is", null);
  if (error) throw error;

  const window = syncWindow(now);
  const results: SyncResult[] = [];
  for (const client of clients) {
    const accessToken = client.client_secrets?.meta_access_token;
    if (!client.meta_ad_account_id || !accessToken) continue;

    try {
      const insights = await fetchDailyAdInsights({
        accessToken,
        adAccountId: client.meta_ad_account_id,
        ...window,
        fetch: fetchFn,
        baseUrl,
      });
      const syncedAt = new Date().toISOString();
      const { error: upsertError } = await db.from("ad_insights_daily").upsert(
        insights.map((row) => ({ ...row, client_id: client.id, synced_at: syncedAt })),
        { onConflict: "client_id,ad_id,date" },
      );
      if (upsertError) throw upsertError;
      log.info("meta spend synced", { clientId: client.id, rows: insights.length, ...window });
      results.push({ clientId: client.id, rows: insights.length });
    } catch (err) {
      log.error("meta spend sync failed", { clientId: client.id, err });
      results.push({
        clientId: client.id,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return results;
}
