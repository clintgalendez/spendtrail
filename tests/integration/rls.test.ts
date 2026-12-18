import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { adminClient, anonClient, createTenant, type Tenant } from "./helpers";

const admin = adminClient();
let a: Tenant;
let b: Tenant;

async function addRows(clientId: string, tag: string) {
  const now = new Date().toISOString();
  const email = `${tag}@example.test`;
  const inserts = [
    admin.from("ad_insights_daily").insert({
      client_id: clientId,
      ad_id: `ad-${tag}`,
      date: "2026-01-01",
      ad_name: `Ad ${tag}`,
      campaign_id: `cmp-${tag}`,
      campaign_name: `Campaign ${tag}`,
      spend_cents: 1000,
    }),
    admin.from("leads").insert({ client_id: clientId, external_id: tag, email, created_at: now }),
    admin.from("calls").insert({
      client_id: clientId,
      external_id: tag,
      email,
      booked_at: now,
      starts_at: now,
    }),
    admin.from("payments").insert({
      client_id: clientId,
      stripe_charge_id: `ch_${tag}`,
      email,
      amount_cents: 5000,
      paid_at: now,
    }),
    admin.from("client_secrets").insert({ client_id: clientId, stripe_webhook_secret: "whsec_x" }),
  ];
  for (const { error } of await Promise.all(inserts)) if (error) throw error;
}

const tenantTables = ["ad_insights_daily", "leads", "calls", "payments"] as const;

beforeAll(async () => {
  [a, b] = await Promise.all([createTenant(admin), createTenant(admin)]);
  await Promise.all([
    addRows(a.clientId, `a-${a.clientId}`),
    addRows(b.clientId, `b-${b.clientId}`),
  ]);
});

afterAll(async () => {
  await Promise.all([a?.cleanup(), b?.cleanup()]);
});

describe("row-level security", () => {
  test.each(tenantTables)("a member reads their own client's %s", async (table) => {
    const { data, error } = await a.user
      .from(table)
      .select("client_id")
      .eq("client_id", a.clientId);
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
  });

  test.each(tenantTables)("a member reads none of another client's %s", async (table) => {
    const { data, error } = await a.user
      .from(table)
      .select("client_id")
      .eq("client_id", b.clientId);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  test("a member sees only their own client and membership", async () => {
    const clients = await a.user.from("clients").select("id");
    expect(clients.data).toEqual([{ id: a.clientId }]);

    const members = await a.user.from("client_members").select("client_id, user_id");
    expect(members.data).toEqual([{ client_id: a.clientId, user_id: a.userId }]);
  });

  test("client secrets are not readable by members", async () => {
    const { data, error } = await a.user.from("client_secrets").select("*");
    expect(data).toBeNull();
    expect(error?.code).toBe("42501"); // insufficient_privilege
  });

  test("members cannot write ingestion tables", async () => {
    const { error } = await a.user.from("leads").insert({
      client_id: a.clientId,
      external_id: "forged",
      email: "forged@example.test",
      created_at: new Date().toISOString(),
    });
    expect(error?.code).toBe("42501");
  });

  test.each(["clients", ...tenantTables] as const)(
    "anonymous users cannot read %s",
    async (table) => {
      const { data, error } = await anonClient().from(table).select("*").limit(1);
      expect(data).toBeNull();
      expect(error?.code).toBe("42501");
    },
  );
});
