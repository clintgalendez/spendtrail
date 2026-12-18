import type { SupabaseClient } from "@supabase/supabase-js";
import Stripe from "stripe";
import type { Database } from "@/lib/database.types";
import { emailSchema } from "@/lib/email";
import { log } from "@/lib/log";

/**
 * Verifies a webhook delivery from a client's own Stripe account. No API key is needed:
 * the endpoint only receives events, it never calls Stripe.
 * Throws `Stripe.errors.StripeSignatureVerificationError` for a bad or stale signature.
 */
export const verifyStripeEvent = (payload: string, signature: string, secret: string) =>
  Stripe.webhooks.constructEventAsync(payload, signature, secret);

/** The email to attribute a charge by: the billing email, else the receipt email. */
function chargeEmail(charge: Stripe.Charge): string | null {
  const parsed = emailSchema.safeParse(charge.billing_details?.email ?? charge.receipt_email);
  return parsed.success ? parsed.data : null;
}

/**
 * Records successful charges and their refunds. Stripe retries and may deliver events
 * out of order, so every write is an idempotent upsert of the charge snapshot, with the
 * refunded amount kept at the highest value seen.
 */
export async function ingestStripeEvent(
  db: SupabaseClient<Database>,
  client: { id: string; currency: string },
  event: Stripe.Event,
): Promise<"stored" | "ignored"> {
  if (event.type !== "charge.succeeded" && event.type !== "charge.refunded") return "ignored";

  const charge = event.data.object;
  if (charge.currency.toUpperCase() !== client.currency) {
    log.warn("charge in another currency skipped", {
      clientId: client.id,
      chargeId: charge.id,
      currency: charge.currency,
    });
    return "ignored";
  }

  // A SQL function, because the refunded amount must only ever increase (see migration).
  const { error } = await db.rpc("record_stripe_charge", {
    p_client_id: client.id,
    p_charge_id: charge.id,
    p_amount_cents: charge.amount,
    p_refunded_cents: charge.amount_refunded,
    p_paid_at: new Date(charge.created * 1000).toISOString(),
    p_email: chargeEmail(charge) ?? undefined,
  });
  if (error) throw error;
  return "stored";
}
