import { eventSchema, ingestEvent, UnknownCallError } from "@/lib/ingest/events";
import { log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { bearerToken, hashToken } from "@/lib/tokens";

/**
 * Leads and call outcomes from CRM and calendar automations.
 * Authenticated with the client's bearer token, which identifies the client.
 */
export async function POST(request: Request) {
  const token = bearerToken(request.headers.get("authorization"));
  if (!token) return Response.json({ error: "Missing bearer token" }, { status: 401 });

  const db = createAdminClient();
  // Lookup by hash: the token itself is never stored, and equality on a digest
  // leaks nothing useful through timing.
  const { data: secret, error } = await db
    .from("client_secrets")
    .select("client_id")
    .eq("events_token_hash", hashToken(token))
    .maybeSingle();
  if (error) throw error;
  if (!secret) return Response.json({ error: "Invalid token" }, { status: 401 });
  const clientId = secret.client_id;

  const body: unknown = await request.json().catch(() => undefined);
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    log.warn("event rejected", { clientId, issues });
    return Response.json({ error: "Invalid event", issues }, { status: 400 });
  }

  const event = parsed.data;
  try {
    await ingestEvent(db, clientId, event);
  } catch (err) {
    if (!(err instanceof UnknownCallError)) throw err;
    // The sender retries, so an outcome that overtakes its booking is applied later.
    log.warn("call not found", { clientId, type: event.type, externalId: event.id });
    return Response.json({ error: err.message }, { status: 404 });
  }

  log.info("event ingested", { clientId, type: event.type, externalId: event.id });
  return Response.json({ ok: true });
}
