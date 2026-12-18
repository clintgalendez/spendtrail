import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

type GeneratedRow = Database["public"]["Functions"]["ad_report"]["Returns"][number];

/**
 * One row per ad, plus one row with a null `ad_id` for unattributed activity.
 * Generated types cannot express nullable columns of a SQL function, hence the override.
 */
export type AdReportRow = Omit<GeneratedRow, "ad_id" | "ad_name" | "campaign_name"> & {
  ad_id: string | null;
  ad_name: string | null;
  campaign_name: string | null;
};

export type DateRange = { from: string; to: string };

export async function fetchAdReport(
  supabase: SupabaseClient<Database>,
  clientId: string,
  range: DateRange,
): Promise<AdReportRow[]> {
  const { data, error } = await supabase.rpc("ad_report", {
    p_client_id: clientId,
    p_from: range.from,
    p_to: range.to,
  });
  if (error) throw error;
  return data;
}

export type Totals = Pick<
  AdReportRow,
  "spend_cents" | "leads" | "calls_booked" | "calls_showed" | "sales" | "revenue_cents"
>;

export function sumRows(rows: AdReportRow[]): Totals {
  const totals: Totals = {
    spend_cents: 0,
    leads: 0,
    calls_booked: 0,
    calls_showed: 0,
    sales: 0,
    revenue_cents: 0,
  };
  for (const row of rows) {
    for (const key of Object.keys(totals) as (keyof Totals)[]) totals[key] += row[key];
  }
  return totals;
}

/** `numerator / denominator`, or null when the denominator is zero (shown as "–"). */
export const ratio = (numerator: number, denominator: number): number | null =>
  denominator > 0 ? numerator / denominator : null;

export function derivedMetrics(t: Totals) {
  return {
    roas: ratio(t.revenue_cents, t.spend_cents),
    costPerLeadCents: ratio(t.spend_cents, t.leads),
    costPerCallCents: ratio(t.spend_cents, t.calls_booked),
    showRate: ratio(t.calls_showed, t.calls_booked),
    closeRate: ratio(t.sales, t.calls_showed),
  };
}
