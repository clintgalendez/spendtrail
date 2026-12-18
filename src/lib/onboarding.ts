// Relative imports with extensions: this module also runs under plain Node (scripts/onboard.ts).
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "./database.types.ts";
import { emailSchema } from "./email.ts";
import { generateToken, hashToken } from "./tokens.ts";

export const onboardingSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: emailSchema,
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Use a 3-letter ISO 4217 code."),
  metaAdAccountId: z
    .string()
    .regex(/^act_\d+$/, "Meta ad account IDs look like act_1234567890.")
    .optional(),
  stripeWebhookSecret: z.string().startsWith("whsec_").optional(),
  metaAccessToken: z.string().min(21).optional(),
});

export type OnboardingInput = z.input<typeof onboardingSchema>;

export type OnboardingResult = {
  clientId: string;
  email: string;
  userId: string;
  invited: boolean;
  /** Bearer token for the CRM and calendar webhook. Shown once; only its hash is stored. */
  eventsToken: string;
};

export class OnboardingError extends Error {}

/** The ID of the existing user with this email, if any. */
async function findUserId(
  db: SupabaseClient<Database>,
  email: string,
): Promise<string | undefined> {
  // shortcut: scans the first 1,000 users; switch to an RPC on auth.users past that size.
  const { data, error } = await db.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  return data.users.find((u) => u.email === email)?.id;
}

/**
 * Sets up a client the same way every time: invite (or reuse) the login, then create the
 * client, membership and credentials in one database transaction. If that transaction
 * fails, a login invited by this run is deleted again.
 */
export async function onboardClient(
  db: SupabaseClient<Database>,
  rawInput: OnboardingInput,
): Promise<OnboardingResult> {
  const input = onboardingSchema.parse(rawInput);

  const { data: taken, error: lookupError } = await db
    .from("clients")
    .select("id")
    .eq("name", input.name)
    .maybeSingle();
  if (lookupError) throw lookupError;
  if (taken) throw new OnboardingError(`A client named "${input.name}" already exists.`);

  let userId = await findUserId(db, input.email);
  const invited = !userId;
  if (!userId) {
    const { data, error } = await db.auth.admin.inviteUserByEmail(input.email);
    if (error) throw error;
    userId = data.user.id;
  }

  const eventsToken = generateToken();
  const { data: clientId, error } = await db.rpc("onboard_client", {
    p_name: input.name,
    p_currency: input.currency,
    p_user_id: userId,
    p_events_token_hash: hashToken(eventsToken),
    p_meta_ad_account_id: input.metaAdAccountId,
    p_stripe_webhook_secret: input.stripeWebhookSecret,
    p_meta_access_token: input.metaAccessToken,
  });
  if (error) {
    if (invited) await db.auth.admin.deleteUser(userId);
    throw error.code === "23505"
      ? new OnboardingError(`Already in use: ${error.details ?? error.message}`)
      : error;
  }

  return { clientId, email: input.email, userId, invited, eventsToken };
}
