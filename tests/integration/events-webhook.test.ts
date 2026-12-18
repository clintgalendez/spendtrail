import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { POST } from "@/app/api/webhooks/events/route";
import { generateToken, hashToken } from "@/lib/tokens";
import { adminClient, createTenant, type Tenant } from "./helpers";

const admin = adminClient();
let tenant: Tenant;
let other: Tenant;
const token = generateToken();

function post(body: unknown, authorization: string | null = `Bearer ${token}`) {
  const headers = new Headers({ "content-type": "application/json" });
  if (authorization) headers.set("authorization", authorization);
  return POST(
    new Request("http://localhost/api/webhooks/events", {
      method: "POST",
      headers,
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

const lead = {
  type: "lead.created",
  id: "contact_1",
  email: "Jane.Doe@Example.TEST",
  name: "Jane Doe",
  created_at: "2026-03-01T10:00:00Z",
  ad_id: "120200000000000101",
  utm_source: "facebook",
};

const leadsOf = (clientId: string) =>
  admin.from("leads").select("external_id, email, full_name, ad_id").eq("client_id", clientId);

beforeAll(async () => {
  [tenant, other] = await Promise.all([createTenant(admin), createTenant(admin)]);
  const { error } = await admin
    .from("client_secrets")
    .insert({ client_id: tenant.clientId, events_token_hash: hashToken(token) });
  if (error) throw error;
});

afterAll(async () => {
  await Promise.all([tenant?.cleanup(), other?.cleanup()]);
});

describe("authentication", () => {
  test("rejects a request without a bearer token", async () => {
    const res = await post(lead, null);
    expect(res.status).toBe(401);
  });

  test("rejects an unknown token", async () => {
    const res = await post(lead, `Bearer ${generateToken()}`);
    expect(res.status).toBe(401);
    expect((await leadsOf(tenant.clientId)).data).toEqual([]);
  });
});

describe("validation", () => {
  test("rejects malformed JSON", async () => {
    expect((await post("{not json")).status).toBe(400);
  });

  test("returns field-level issues for an invalid event", async () => {
    const res = await post({ ...lead, email: "not-an-email", created_at: "yesterday" });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.issues.map((i: { path: string }) => i.path)).toEqual(["email", "created_at"]);
  });
});

describe("leads", () => {
  test("stores a lead for the token's client with a normalised email, once", async () => {
    expect((await post(lead)).status).toBe(200);
    expect((await post(lead)).status).toBe(200); // retried delivery

    expect((await leadsOf(tenant.clientId)).data).toEqual([
      {
        external_id: "contact_1",
        email: "jane.doe@example.test",
        full_name: "Jane Doe",
        ad_id: "120200000000000101",
      },
    ]);
    expect((await leadsOf(other.clientId)).data).toEqual([]);
  });

  test("a later delivery for the same lead updates it", async () => {
    await post({ ...lead, name: "Jane D." });
    const { data } = await leadsOf(tenant.clientId);
    expect(data?.map((l) => l.full_name)).toEqual(["Jane D."]);
  });
});

describe("calls", () => {
  const booked = {
    type: "call.booked",
    id: "appt_1",
    email: "jane.doe@example.test",
    booked_at: "2026-03-01T12:00:00Z",
    starts_at: "2026-03-03T15:00:00+01:00",
  };
  const callOf = async () =>
    (
      await admin
        .from("calls")
        .select("status, starts_at")
        .eq("client_id", tenant.clientId)
        .eq("external_id", "appt_1")
        .single()
    ).data;

  test("records a booking and its outcome", async () => {
    expect((await post(booked)).status).toBe(200);
    expect(await callOf()).toEqual({ status: "booked", starts_at: "2026-03-03T14:00:00+00:00" });

    expect(
      (await post({ type: "call.status_changed", id: "appt_1", status: "showed" })).status,
    ).toBe(200);
    expect((await callOf())?.status).toBe("showed");
  });

  test("a redelivered booking does not undo the outcome", async () => {
    await post(booked);
    expect((await callOf())?.status).toBe("showed");
  });

  test("an outcome for an unknown call is a 404 so the sender retries", async () => {
    const res = await post({ type: "call.status_changed", id: "appt_missing", status: "no_show" });
    expect(res.status).toBe(404);
  });
});
