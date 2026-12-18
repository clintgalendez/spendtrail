import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { GET } from "@/app/api/cron/meta-sync/route";
import { syncMetaSpend } from "@/lib/meta/sync";
import { adminClient, createTenant, type Tenant } from "./helpers";

const admin = adminClient();
let ok: Tenant;
let broken: Tenant;
const okAccount = `act_${Date.now()}1`;
const brokenAccount = `act_${Date.now()}2`;
const now = new Date("2026-03-08T06:00:00Z");

/** A stand-in for the Graph API: spend per account, or an error for the broken one. */
function fakeMeta(spendByDay: Record<string, string>) {
  return vi.fn<typeof fetch>(async (input) => {
    const url = new URL(String(input));
    if (url.pathname.includes(brokenAccount)) {
      return Response.json(
        { error: { message: "Invalid OAuth access token", code: 190 } },
        { status: 400 },
      );
    }
    const data = Object.entries(spendByDay).map(([date, spend]) => ({
      ad_id: "ad-1",
      ad_name: "Ad one",
      campaign_id: "cmp-1",
      campaign_name: "Campaign",
      date_start: date,
      spend,
      impressions: "100",
      clicks: "4",
    }));
    return Response.json({ data });
  });
}

const spendOf = async (clientId: string) =>
  (
    await admin
      .from("ad_insights_daily")
      .select("date, spend_cents")
      .eq("client_id", clientId)
      .order("date")
  ).data;

beforeAll(async () => {
  [ok, broken] = await Promise.all([createTenant(admin), createTenant(admin)]);
  for (const [tenant, account] of [
    [ok, okAccount],
    [broken, brokenAccount],
  ] as const) {
    const { error } = await admin
      .from("clients")
      .update({ meta_ad_account_id: account })
      .eq("id", tenant.clientId);
    if (error) throw error;
    const secret = await admin.from("client_secrets").insert({
      client_id: tenant.clientId,
      meta_access_token: "EAAB-test-token-that-is-long-enough",
    });
    if (secret.error) throw secret.error;
  }
});

afterAll(async () => {
  await Promise.all([ok?.cleanup(), broken?.cleanup()]);
});

afterEach(() => vi.unstubAllEnvs());

describe("syncMetaSpend", () => {
  test("stores spend, isolates a failing client, and reruns idempotently", async () => {
    const meta = fakeMeta({ "2026-03-06": "12.34", "2026-03-07": "5.00" });

    const first = await syncMetaSpend(admin, { now, fetch: meta });
    expect(first).toEqual(
      expect.arrayContaining([
        { clientId: ok.clientId, rows: 2 },
        { clientId: broken.clientId, error: "Invalid OAuth access token" },
      ]),
    );
    await syncMetaSpend(admin, { now, fetch: meta });

    expect(await spendOf(ok.clientId)).toEqual([
      { date: "2026-03-06", spend_cents: 1234 },
      { date: "2026-03-07", spend_cents: 500 },
    ]);
    expect(await spendOf(broken.clientId)).toEqual([]);

    const window = new URL(String(meta.mock.calls[0]![0])).searchParams.get("time_range");
    expect(JSON.parse(window!)).toEqual({ since: "2026-03-01", until: "2026-03-07" });
  });

  test("a later run overwrites spend Meta has revised", async () => {
    await syncMetaSpend(admin, { now, fetch: fakeMeta({ "2026-03-07": "6.50" }) });
    expect((await spendOf(ok.clientId))?.find((r) => r.date === "2026-03-07")?.spend_cents).toBe(
      650,
    );
  });
});

describe("GET /api/cron/meta-sync", () => {
  const call = (authorization?: string) =>
    GET(
      new Request("http://localhost/api/cron/meta-sync", {
        headers: authorization ? { authorization } : {},
      }),
    );

  test("refuses every request when no cron secret is configured", async () => {
    vi.stubEnv("CRON_SECRET", undefined);
    expect((await call("Bearer anything")).status).toBe(401);
  });

  test("refuses a missing or wrong secret", async () => {
    vi.stubEnv("CRON_SECRET", "a-cron-secret-for-tests");
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong-secret-of-other-len")).status).toBe(401);
    expect((await call("Bearer a-cron-secret-for-testz")).status).toBe(401);
  });
});
