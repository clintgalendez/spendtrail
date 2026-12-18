// Usage: npm run onboard -- --name "Acme Dental" --email owner@acme.test [--currency USD] [--meta-ad-account act_123]
// Credentials are read from the environment so they stay out of shell history and `ps`:
//   STRIPE_WEBHOOK_SECRET  the client's Stripe endpoint signing secret (whsec_...)
//   META_ACCESS_TOKEN      a system user token with read access to the client's ad account
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "../src/lib/database.types.ts";
import { onboardClient, OnboardingError } from "../src/lib/onboarding.ts";

const { values } = parseArgs({
  options: {
    name: { type: "string" },
    email: { type: "string" },
    currency: { type: "string", default: "USD" },
    "meta-ad-account": { type: "string" },
  },
});

const isLocal = (url: string) => ["localhost", "127.0.0.1"].includes(new URL(url).hostname);

const env = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    SUPABASE_SECRET_KEY: z.string().min(1),
    APP_URL: z.url().default("http://localhost:3000"),
  })
  // The printed URLs go into the client's CRM and Stripe, so they must reach the deployed app.
  .refine((e) => isLocal(e.NEXT_PUBLIC_SUPABASE_URL) || !isLocal(e.APP_URL), {
    path: ["APP_URL"],
    message: "set it to the deployed app's URL when onboarding against a hosted database",
  })
  .safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    APP_URL: process.env.APP_URL || undefined,
  });

if (!env.success) {
  const issues = env.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`);
  console.error(`Invalid environment:\n${issues.join("\n")}`);
  process.exit(1);
}

const db = createClient<Database>(env.data.NEXT_PUBLIC_SUPABASE_URL, env.data.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

try {
  const result = await onboardClient(db, {
    name: values.name ?? "",
    email: values.email ?? "",
    currency: values.currency,
    metaAdAccountId: values["meta-ad-account"],
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || undefined,
    metaAccessToken: process.env.META_ACCESS_TOKEN || undefined,
  });

  console.log(`
Client created: ${values.name} (${result.clientId})
Login: ${result.email} ${result.invited ? "(invite email sent)" : "(existing user, added to this client)"}

CRM and calendar webhook (see docs/webhooks.md):
  POST ${env.data.APP_URL}/api/webhooks/events
  Authorization: Bearer ${result.eventsToken}
  This token is shown once. Store it in the client's automation now.

Stripe webhook endpoint (events: charge.succeeded, charge.refunded):
  ${env.data.APP_URL}/api/webhooks/stripe/${result.clientId}
`);
} catch (err) {
  if (err instanceof z.ZodError) {
    console.error(
      `Invalid input:\n${err.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n")}`,
    );
  } else if (err instanceof OnboardingError) {
    console.error(err.message);
  } else {
    console.error(err);
  }
  process.exitCode = 1;
}
