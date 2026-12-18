import { z } from "zod";
import { decimalToCents } from "@/lib/money";

export const GRAPH_API_VERSION = "v26.0";

const insightRowSchema = z.object({
  ad_id: z.string().min(1),
  ad_name: z.string(),
  campaign_id: z.string().min(1),
  campaign_name: z.string(),
  date_start: z.iso.date(),
  spend: z.string().transform(decimalToCents),
  impressions: z.coerce.number().int().nonnegative().default(0),
  clicks: z.coerce.number().int().nonnegative().default(0),
});

const pageSchema = z.object({
  data: z.array(insightRowSchema),
  paging: z.object({ next: z.url().optional() }).optional(),
});

const errorSchema = z.object({
  error: z.object({
    message: z.string(),
    code: z.number(),
    error_subcode: z.number().optional(),
    fbtrace_id: z.string().optional(),
  }),
});

export type DailyAdInsight = {
  ad_id: string;
  ad_name: string;
  campaign_id: string;
  campaign_name: string;
  date: string;
  spend_cents: number;
  impressions: number;
  clicks: number;
};

export class MetaApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: number,
    readonly fbtraceId?: string,
  ) {
    super(message);
    this.name = "MetaApiError";
  }
}

type Options = {
  accessToken: string;
  adAccountId: string;
  since: string;
  until: string;
  fetch?: typeof fetch;
  baseUrl?: string;
};

/** Daily spend per ad for an ad account and inclusive date range, following every page. */
export async function fetchDailyAdInsights({
  accessToken,
  adAccountId,
  since,
  until,
  fetch: fetchFn = fetch,
  baseUrl = "https://graph.facebook.com",
}: Options): Promise<DailyAdInsight[]> {
  const url = new URL(`${baseUrl}/${GRAPH_API_VERSION}/${adAccountId}/insights`);
  url.search = new URLSearchParams({
    level: "ad",
    time_increment: "1",
    time_range: JSON.stringify({ since, until }),
    fields: "ad_id,ad_name,campaign_id,campaign_name,spend,impressions,clicks",
    limit: "500",
  }).toString();

  const rows: DailyAdInsight[] = [];
  let next: string | undefined = url.toString();
  while (next) {
    // The token goes in a header, not the URL, so it never lands in access logs.
    const res = await fetchFn(next, { headers: { authorization: `Bearer ${accessToken}` } });
    const body: unknown = await res.json().catch(() => undefined);
    if (!res.ok) {
      const parsed = errorSchema.safeParse(body);
      if (parsed.success) {
        const { message, code, fbtrace_id } = parsed.data.error;
        throw new MetaApiError(message, res.status, code, fbtrace_id);
      }
      throw new MetaApiError(`Meta API returned HTTP ${res.status}`, res.status);
    }
    const page = pageSchema.parse(body);
    for (const { date_start, spend, ...rest } of page.data) {
      rows.push({ ...rest, date: date_start, spend_cents: spend });
    }
    next = page.paging?.next;
  }
  return rows;
}
