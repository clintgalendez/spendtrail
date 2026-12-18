import { afterAll, beforeAll, expect, test } from "vitest";
import { fetchAdReport, type AdReportRow } from "@/lib/report";
import { adminClient, createTenant, type Tenant } from "./helpers";

const admin = adminClient();
let tenant: Tenant;
let outsider: Tenant;

const range = { from: "2026-03-01", to: "2026-03-02" };

async function insert<T extends "ad_insights_daily" | "leads" | "calls" | "payments">(
  table: T,
  rows: Record<string, unknown>[],
) {
  const withClient = rows.map((r) => ({ client_id: tenant.clientId, ...r }));
  // Fixture rows are hand-built; the cast keeps the table list readable.
  const { error } = await admin.from(table).insert(withClient as never);
  if (error) throw error;
}

beforeAll(async () => {
  [tenant, outsider] = await Promise.all([createTenant(admin), createTenant(admin)]);
  const ad = (ad_id: string, date: string, ad_name: string, spend_cents: number) => ({
    ad_id,
    date,
    ad_name,
    campaign_id: "cmp-1",
    campaign_name: "Campaign 1",
    spend_cents,
  });
  await insert("ad_insights_daily", [
    ad("A", "2026-02-28", "A", 9999), // before the range
    ad("A", "2026-03-01", "A", 1000),
    ad("A", "2026-03-02", "A v2", 2000), // renamed: report shows the latest name
    ad("B", "2026-03-01", "B", 500),
  ]);

  const lead = (external_id: string, email: string, ad_id: string | null, created_at: string) => ({
    external_id,
    email,
    ad_id,
    created_at,
  });
  await insert("leads", [
    lead("L1", "one@example.test", "A", "2026-03-01T10:00:00Z"),
    lead("L2", "two@example.test", "B", "2026-03-01T11:00:00Z"),
    lead("L3", "one@example.test", "B", "2026-03-02T09:00:00Z"), // same person, later ad
    lead("L4", "three@example.test", null, "2026-03-01T12:00:00Z"), // organic
    lead("L5", "four@example.test", "A", "2026-02-27T12:00:00Z"), // before the range
    lead("L6", "early@example.test", "A", "2026-03-01T23:00:00Z"), // after its payment
    lead("L7", "late@example.test", "B", "2026-03-02T23:59:59Z"), // last second of range
  ]);

  const call = (external_id: string, email: string, booked_at: string, status: string) => ({
    external_id,
    email,
    booked_at,
    starts_at: booked_at,
    status,
  });
  await insert("calls", [
    call("C1", "one@example.test", "2026-03-01T12:00:00Z", "showed"), // L1 -> A
    call("C2", "one@example.test", "2026-03-02T10:00:00Z", "no_show"), // L3 -> B
    call("C3", "nobody@example.test", "2026-03-01T13:00:00Z", "showed"), // no lead
    call("C4", "two@example.test", "2026-03-03T00:00:00Z", "booked"), // after the range
  ]);

  const payment = (
    id: string,
    email: string | null,
    paid_at: string,
    amount: number,
    refunded = 0,
  ) => ({
    stripe_charge_id: id,
    email,
    paid_at,
    amount_cents: amount,
    refunded_cents: refunded,
  });
  await insert("payments", [
    payment("P1", "one@example.test", "2026-03-02T12:00:00Z", 10000, 2500), // L3 -> B, net 7500
    payment("P2", "four@example.test", "2026-03-01T08:00:00Z", 5000), // L5 -> A
    payment("P3", "two@example.test", "2026-03-02T08:00:00Z", 3000, 3000), // fully refunded
    payment("P4", null, "2026-03-01T09:00:00Z", 2000), // no email
    payment("P5", "one@example.test", "2026-03-03T00:00:00Z", 8000), // after the range
    payment("P6", "early@example.test", "2026-03-01T08:00:00Z", 4000), // lead came later
  ]);
});

afterAll(async () => {
  await Promise.all([tenant?.cleanup(), outsider?.cleanup()]);
});

const expected: AdReportRow[] = [
  {
    ad_id: "B",
    ad_name: "B",
    campaign_name: "Campaign 1",
    spend_cents: 500,
    leads: 3, // L2, L3, L7
    calls_booked: 1, // C2
    calls_showed: 0,
    sales: 1, // P1 (P3 was fully refunded)
    revenue_cents: 7500, // P1 net of refund + P3 net zero
  },
  {
    ad_id: "A",
    ad_name: "A v2",
    campaign_name: "Campaign 1",
    spend_cents: 3000,
    leads: 2, // L1, L6
    calls_booked: 1, // C1
    calls_showed: 1,
    sales: 1, // P2
    revenue_cents: 5000,
  },
  {
    ad_id: null,
    ad_name: null,
    campaign_name: null,
    spend_cents: 0,
    leads: 1, // L4
    calls_booked: 1, // C3
    calls_showed: 1,
    sales: 2, // P4, P6
    revenue_cents: 6000,
  },
];

test("attributes spend, leads, calls and revenue to ads by last touch", async () => {
  const rows = await fetchAdReport(tenant.user, tenant.clientId, range);
  expect(rows).toEqual(expected);
});

test("the admin client gets the same report as the member", async () => {
  expect(await fetchAdReport(admin, tenant.clientId, range)).toEqual(expected);
});

test("a member of another client gets an empty report", async () => {
  expect(await fetchAdReport(outsider.user, tenant.clientId, range)).toEqual([]);
});

test("an empty range returns no rows", async () => {
  expect(
    await fetchAdReport(tenant.user, tenant.clientId, { from: "2025-01-01", to: "2025-01-31" }),
  ).toEqual([]);
});
