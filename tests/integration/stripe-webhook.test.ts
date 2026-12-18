import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { POST } from "@/app/api/webhooks/stripe/[clientId]/route";
import { adminClient, createTenant, type Tenant } from "./helpers";

const admin = adminClient();
const secret = `whsec_${randomUUID().replaceAll("-", "")}`;
let tenant: Tenant;

function chargeEvent(
  type: "charge.succeeded" | "charge.refunded" | "customer.created",
  charge: {
    id: string;
    amount?: number;
    amount_refunded?: number;
    currency?: string;
    email?: string | null;
  },
) {
  return {
    id: `evt_${randomUUID()}`,
    object: "event",
    type,
    created: 1772359200,
    data: {
      object: {
        id: charge.id,
        object: "charge",
        amount: charge.amount ?? 150000,
        amount_refunded: charge.amount_refunded ?? 0,
        currency: charge.currency ?? "usd",
        created: 1772359200, // 2026-03-01T10:00:00Z
        billing_details: { email: charge.email === undefined ? "Jane@Example.TEST" : charge.email },
        receipt_email: null,
      },
    },
  };
}

async function deliver(
  event: unknown,
  {
    clientId = tenant.clientId,
    signingSecret = secret,
    signature,
  }: { clientId?: string; signingSecret?: string; signature?: string | null } = {},
) {
  const payload = JSON.stringify(event);
  const header =
    signature === undefined
      ? await Stripe.webhooks.generateTestHeaderStringAsync({ payload, secret: signingSecret })
      : signature;
  const headers = new Headers({ "content-type": "application/json" });
  if (header) headers.set("stripe-signature", header);
  const request = new Request(`http://localhost/api/webhooks/stripe/${clientId}`, {
    method: "POST",
    headers,
    body: payload,
  });
  return POST(request, { params: Promise.resolve({ clientId }) });
}

const paymentsOf = async (clientId = tenant.clientId) =>
  (
    await admin
      .from("payments")
      .select("stripe_charge_id, email, amount_cents, refunded_cents, paid_at")
      .eq("client_id", clientId)
      .order("stripe_charge_id")
  ).data;

beforeAll(async () => {
  tenant = await createTenant(admin);
  const { error } = await admin
    .from("client_secrets")
    .insert({ client_id: tenant.clientId, stripe_webhook_secret: secret });
  if (error) throw error;
});

afterAll(async () => {
  await tenant?.cleanup();
});

describe("routing and signatures", () => {
  test("404 for a malformed or unknown client", async () => {
    expect(
      (await deliver(chargeEvent("charge.succeeded", { id: "ch_x" }), { clientId: "nope" })).status,
    ).toBe(404);
    expect(
      (await deliver(chargeEvent("charge.succeeded", { id: "ch_x" }), { clientId: randomUUID() }))
        .status,
    ).toBe(404);
  });

  test("400 without a signature, with a forged one, or signed with another secret", async () => {
    const event = chargeEvent("charge.succeeded", { id: "ch_forged" });
    expect((await deliver(event, { signature: null })).status).toBe(400);
    expect((await deliver(event, { signature: "t=1,v1=deadbeef" })).status).toBe(400);
    expect((await deliver(event, { signingSecret: "whsec_someone_else" })).status).toBe(400);
    expect(await paymentsOf()).toEqual([]);
  });
});

describe("charges", () => {
  test("records a successful charge once, with a normalised email", async () => {
    const event = chargeEvent("charge.succeeded", { id: "ch_1" });
    expect((await deliver(event)).status).toBe(200);
    expect((await deliver(event)).status).toBe(200); // retried delivery

    expect(await paymentsOf()).toEqual([
      {
        stripe_charge_id: "ch_1",
        email: "jane@example.test",
        amount_cents: 150000,
        refunded_cents: 0,
        paid_at: "2026-03-01T10:00:00+00:00",
      },
    ]);
  });

  test("a refund sets the refunded amount, and a delayed charge.succeeded does not undo it", async () => {
    const refundOf = async (id: string) =>
      (await paymentsOf())?.find((p) => p.stripe_charge_id === id)?.refunded_cents;

    await deliver(chargeEvent("charge.refunded", { id: "ch_1", amount_refunded: 50000 }));
    expect(await refundOf("ch_1")).toBe(50000);

    // The original charge.succeeded snapshot (amount_refunded: 0) arrives late.
    await deliver(chargeEvent("charge.succeeded", { id: "ch_1" }));
    expect(await refundOf("ch_1")).toBe(50000);
  });

  test("partial refunds delivered out of order keep the larger cumulative amount", async () => {
    await deliver(chargeEvent("charge.refunded", { id: "ch_5", amount_refunded: 100000 }));
    await deliver(chargeEvent("charge.refunded", { id: "ch_5", amount_refunded: 40000 }));
    const payment = (await paymentsOf())?.find((p) => p.stripe_charge_id === "ch_5");
    expect(payment).toMatchObject({ amount_cents: 150000, refunded_cents: 100000 });
  });

  test("members cannot call the charge-recording function", async () => {
    const { error } = await tenant.user.rpc("record_stripe_charge", {
      p_client_id: tenant.clientId,
      p_charge_id: "ch_forged",
      p_amount_cents: 1,
      p_refunded_cents: 0,
      p_paid_at: new Date().toISOString(),
    });
    expect(error?.code).toBe("42501");
  });

  test("a charge without a usable email is stored as unattributable", async () => {
    await deliver(chargeEvent("charge.succeeded", { id: "ch_2", email: null }));
    const payment = (await paymentsOf())?.find((p) => p.stripe_charge_id === "ch_2");
    expect(payment?.email).toBeNull();
  });

  test("ignores other event types and charges in another currency", async () => {
    expect((await deliver(chargeEvent("customer.created", { id: "ch_3" }))).status).toBe(200);
    expect(
      (await deliver(chargeEvent("charge.succeeded", { id: "ch_4", currency: "eur" }))).status,
    ).toBe(200);
    const ids = (await paymentsOf())?.map((p) => p.stripe_charge_id);
    expect(ids).toEqual(["ch_1", "ch_2", "ch_5"]);
  });
});
