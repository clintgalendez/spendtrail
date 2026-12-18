import Stripe from "stripe";
import { z } from "zod";
import { ingestStripeEvent, verifyStripeEvent } from "@/lib/ingest/stripe";
import { log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Charges and refunds from one client's Stripe account. The path names the client;
 * the signature, checked with that client's signing secret, proves the sender.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/webhooks/stripe/[clientId]">) {
  const { clientId } = await ctx.params;
  if (!z.uuid().safeParse(clientId).success) {
    return Response.json({ error: "Unknown client" }, { status: 404 });
  }

  const db = createAdminClient();
  const { data: client, error } = await db
    .from("clients")
    .select("id, currency, client_secrets(stripe_webhook_secret)")
    .eq("id", clientId)
    .maybeSingle();
  if (error) throw error;
  const secret = client?.client_secrets?.stripe_webhook_secret;
  if (!client || !secret) return Response.json({ error: "Unknown client" }, { status: 404 });

  const signature = request.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "Missing signature" }, { status: 400 });

  // Verification needs the exact bytes Stripe signed, so read the raw body.
  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = await verifyStripeEvent(payload, signature, secret);
  } catch (err) {
    if (!(err instanceof Stripe.errors.StripeSignatureVerificationError)) throw err;
    log.warn("stripe signature rejected", { clientId });
    return Response.json({ error: "Invalid signature" }, { status: 400 });
  }

  const outcome = await ingestStripeEvent(db, client, event);
  log.info("stripe event handled", { clientId, eventId: event.id, type: event.type, outcome });
  return Response.json({ received: true });
}
