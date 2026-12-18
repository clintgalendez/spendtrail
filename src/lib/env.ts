import { z } from "zod";

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

const serverSchema = publicSchema.extend({
  SUPABASE_SECRET_KEY: z.string().min(1),
  // Optional so the app runs without scheduled syncs; the cron route refuses all calls without it.
  CRON_SECRET: z.string().min(16).optional(),
});

/** Parses `source` against `schema`, failing with the names (never the values) of bad variables. */
export function parseEnv<S extends z.ZodType>(schema: S, source: Record<string, unknown>) {
  // `NAME=` in an env file means "not set", not "set to an empty string".
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== ""));
  const result = schema.safeParse(cleaned);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `${i.path.join(".")} (${i.message})`);
    throw new Error(`Invalid environment variables: ${problems.join(", ")}`);
  }
  return result.data as z.infer<S>;
}

// Parsed on use rather than at import, so `next build` does not need runtime secrets.
// NEXT_PUBLIC_* must be referenced literally for Next.js to inline them in browser bundles.
export const publicEnv = () =>
  parseEnv(publicSchema, {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });

export const serverEnv = () => parseEnv(serverSchema, process.env);
