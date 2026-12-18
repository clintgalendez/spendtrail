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
 * out of order, so every write is an upsert of absolute values from the charge object.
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

  const { error } = await db.from("payments").upsert(
    {
      client_id: client.id,
      stripe_charge_id: charge.id,
      email: chargeEmail(charge),
      amount_cents: charge.amount,
      refunded_cents: charge.amount_refunded,
      paid_at: new Date(charge.created * 1000).toISOString(),
    },
    { onConflict: "client_id,stripe_charge_id" },
  );
  if (error) throw error;
  return "stored";
}
