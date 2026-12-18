import { describe, expect, test, vi } from "vitest";
import { fetchDailyAdInsights, GRAPH_API_VERSION, MetaApiError } from "./insights";

const row = (ad_id: string, date: string, spend: string) => ({
  ad_id,
  ad_name: `Ad ${ad_id}`,
  campaign_id: "c1",
  campaign_name: "Campaign",
  date_start: date,
  date_stop: date,
  spend,
  impressions: "1000",
  clicks: "25",
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const options = {
  accessToken: "token",
  adAccountId: "act_1",
  since: "2026-03-01",
  until: "2026-03-02",
};

describe("fetchDailyAdInsights", () => {
  test("requests daily ad-level insights with the token in a header", async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(json({ data: [] }));
    await fetchDailyAdInsights({ ...options, fetch: fetchFn });

    const [url, init] = fetchFn.mock.calls[0]!;
    const parsed = new URL(String(url));
    expect(parsed.pathname).toBe(`/${GRAPH_API_VERSION}/act_1/insights`);
    expect(Object.fromEntries(parsed.searchParams)).toMatchObject({
      level: "ad",
      time_increment: "1",
      time_range: '{"since":"2026-03-01","until":"2026-03-02"}',
    });
    expect(parsed.searchParams.has("access_token")).toBe(false);
    expect(init?.headers).toEqual({ authorization: "Bearer token" });
  });

  test("follows paging.next and converts every row", async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        json({
          data: [row("a1", "2026-03-01", "10.05")],
          paging: { next: "https://graph.test/page2" },
        }),
      )
      .mockResolvedValueOnce(json({ data: [row("a1", "2026-03-02", "0.1")] }));

    const rows = await fetchDailyAdInsights({ ...options, fetch: fetchFn });

    expect(fetchFn.mock.calls[1]![0]).toBe("https://graph.test/page2");
    expect(rows).toEqual([
      {
        ad_id: "a1",
        ad_name: "Ad a1",
        campaign_id: "c1",
        campaign_name: "Campaign",
        date: "2026-03-01",
        spend_cents: 1005,
        impressions: 1000,
        clicks: 25,
      },
      expect.objectContaining({ date: "2026-03-02", spend_cents: 10 }),
    ]);
  });

  test("surfaces Graph API errors with their code and trace ID", async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(
      json(
        {
          error: {
            message: "User request limit reached",
            code: 17,
            error_subcode: 2446079,
            fbtrace_id: "AbC",
          },
        },
        400,
      ),
    );
    const error = await fetchDailyAdInsights({ ...options, fetch: fetchFn }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(MetaApiError);
    expect(error).toMatchObject({
      message: "User request limit reached",
      status: 400,
      code: 17,
      fbtraceId: "AbC",
    });
  });

  test("handles a non-JSON error body", async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("Bad gateway", { status: 502 }));
    await expect(fetchDailyAdInsights({ ...options, fetch: fetchFn })).rejects.toThrow(
      "Meta API returned HTTP 502",
    );
  });

  test("rejects a malformed row instead of storing bad numbers", async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(json({ data: [row("a1", "2026-03-01", "N/A")] }));
    await expect(fetchDailyAdInsights({ ...options, fetch: fetchFn })).rejects.toThrow();
  });
});
