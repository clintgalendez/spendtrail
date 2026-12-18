import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, test } from "vitest";
import { OnboardingError, onboardClient } from "@/lib/onboarding";
import { hashToken } from "@/lib/tokens";
import { adminClient, createTenant } from "./helpers";

const admin = adminClient();
const clientIds: string[] = [];
const userIds: string[] = [];
const unique = () => randomUUID().slice(0, 8);

async function userIdFor(email: string) {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  return data.users.find((u) => u.email === email)?.id;
}

afterAll(async () => {
  if (clientIds.length) await admin.from("clients").delete().in("id", clientIds);
  await Promise.all(userIds.map((id) => admin.auth.admin.deleteUser(id)));
});

describe("onboardClient", () => {
  const name = `Onboarding test ${unique()}`;
  const email = `owner-${unique()}@example.test`;

  test("invites the user and creates the client, membership and credentials", async () => {
    const result = await onboardClient(admin, {
      name: `  ${name} `,
      email: email.toUpperCase(),
      currency: "eur",
      metaAdAccountId: `act_${Date.now()}`,
      stripeWebhookSecret: "whsec_test",
    });
    clientIds.push(result.clientId);
    userIds.push(result.userId);

    expect(result).toMatchObject({ email, invited: true });
    expect(result.eventsToken).toMatch(/^st_/);

    const { data: client } = await admin
      .from("clients")
      .select(
        "name, currency, client_members(user_id), client_secrets(events_token_hash, stripe_webhook_secret)",
      )
      .eq("id", result.clientId)
      .single();
    expect(client).toEqual({
      name,
      currency: "EUR",
      client_members: [{ user_id: result.userId }],
      client_secrets: {
        events_token_hash: hashToken(result.eventsToken),
        stripe_webhook_secret: "whsec_test",
      },
    });
  });

  test("refuses a duplicate name without inviting anyone", async () => {
    const newEmail = `dup-${unique()}@example.test`;
    await expect(onboardClient(admin, { name, email: newEmail, currency: "USD" })).rejects.toThrow(
      OnboardingError,
    );
    expect(await userIdFor(newEmail)).toBeUndefined();
  });

  test("adds an existing user to a second client instead of inviting again", async () => {
    const result = await onboardClient(admin, { name: `${name} second`, email, currency: "USD" });
    clientIds.push(result.clientId);
    expect(result.invited).toBe(false);

    const { data } = await admin
      .from("client_members")
      .select("client_id")
      .eq("user_id", result.userId);
    expect(data?.map((m) => m.client_id).sort()).toEqual([...clientIds].sort());
  });

  test("rolls back the client and the new login when the database rejects the client", async () => {
    const takenAccount = `act_${Date.now()}9`;
    const first = await onboardClient(admin, {
      name: `Account holder ${unique()}`,
      email: `holder-${unique()}@example.test`,
      currency: "USD",
      metaAdAccountId: takenAccount,
    });
    clientIds.push(first.clientId);
    userIds.push(first.userId);

    const clashName = `Clash ${unique()}`;
    const clashEmail = `clash-${unique()}@example.test`;
    await expect(
      onboardClient(admin, {
        name: clashName,
        email: clashEmail,
        currency: "USD",
        metaAdAccountId: takenAccount,
      }),
    ).rejects.toThrow(/Already in use/);

    expect((await admin.from("clients").select("id").eq("name", clashName)).data).toEqual([]);
    expect(await userIdFor(clashEmail)).toBeUndefined();
  });

  test("validates input before touching anything", async () => {
    await expect(
      onboardClient(admin, { name: "", email: "nope", currency: "dollars" }),
    ).rejects.toThrow();
  });
});

describe("onboard_client SQL function", () => {
  test("is atomic: a failing credentials insert leaves no client behind", async () => {
    const tenant = await createTenant(admin);
    const clashName = `Atomic ${unique()}`;
    const { error } = await admin.rpc("onboard_client", {
      p_name: clashName,
      p_currency: "USD",
      p_user_id: tenant.userId,
      p_events_token_hash: hashToken("x"),
      p_stripe_webhook_secret: "not-a-stripe-secret", // violates the check constraint
    });
    expect(error?.code).toBe("23514");
    expect((await admin.from("clients").select("id").eq("name", clashName)).data).toEqual([]);
    await tenant.cleanup();
  });

  test("cannot be called by signed-in members", async () => {
    const tenant = await createTenant(admin);
    const { error } = await tenant.user.rpc("onboard_client", {
      p_name: `Forged ${unique()}`,
      p_currency: "USD",
      p_user_id: tenant.userId,
      p_events_token_hash: hashToken("y"),
    });
    expect(error?.code).toBe("42501");
    await tenant.cleanup();
  });
});
