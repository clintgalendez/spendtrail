import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/lib/database.types";
import { emailSchema } from "@/lib/email";

const id = z.string().trim().min(1).max(200);
const timestamp = z.iso.datetime({ offset: true });
// Automations often send "" for an empty merge field; store that as null.
const optionalText = z
  .string()
  .trim()
  .max(200)
  .optional()
  .transform((v) => v || null);

/**
 * Events the CRM and calendar automations send. See docs/webhooks.md for the contract.
 * `id` is the sender's ID for the lead or appointment, so retries update the same row.
 */
export const eventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("lead.created"),
    id,
    email: emailSchema,
    name: optionalText,
    created_at: timestamp,
    ad_id: optionalText,
    utm_source: optionalText,
    utm_campaign: optionalText,
  }),
  z.object({
    type: z.literal("call.booked"),
    id,
    email: emailSchema,
    booked_at: timestamp,
    starts_at: timestamp,
  }),
  z.object({
    type: z.literal("call.status_changed"),
    id,
    status: z.enum(["showed", "no_show", "cancelled"]),
  }),
]);

export type IngestEvent = z.infer<typeof eventSchema>;

export class UnknownCallError extends Error {}

/** Writes one validated event for `clientId`. Idempotent: replaying an event is a no-op. */
export async function ingestEvent(
  db: SupabaseClient<Database>,
  clientId: string,
  event: IngestEvent,
): Promise<void> {
  switch (event.type) {
    case "lead.created": {
      const { error } = await db.from("leads").upsert(
        {
          client_id: clientId,
          external_id: event.id,
          email: event.email,
          full_name: event.name,
          ad_id: event.ad_id,
          utm_source: event.utm_source,
          utm_campaign: event.utm_campaign,
          created_at: event.created_at,
        },
        { onConflict: "client_id,external_id" },
      );
      if (error) throw error;
      return;
    }
    case "call.booked": {
      // Status is left out so a redelivered booking cannot undo a later outcome.
      const { error } = await db.from("calls").upsert(
        {
          client_id: clientId,
          external_id: event.id,
          email: event.email,
          booked_at: event.booked_at,
          starts_at: event.starts_at,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "client_id,external_id" },
      );
      if (error) throw error;
      return;
    }
    case "call.status_changed": {
      const { data, error } = await db
        .from("calls")
        .update({ status: event.status, updated_at: new Date().toISOString() })
        .eq("client_id", clientId)
        .eq("external_id", event.id)
        .select("id");
      if (error) throw error;
      if (data.length === 0) throw new UnknownCallError(`No call with id ${event.id}`);
      return;
    }
  }
}
