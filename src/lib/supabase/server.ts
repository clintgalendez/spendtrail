import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import type { Database } from "@/lib/database.types";
import { publicEnv } from "@/lib/env";

/**
 * Supabase client acting as the signed-in user, so row-level security applies.
 * Create one per request.
 */
export async function createClient() {
  // Read cookies first: during prerendering this is where rendering stops, so the
  // environment is only read at request time and builds need no runtime config.
  const cookieStore = await cookies();
  // The auth client reads the clock while loading the session; under runtime
  // prefetching that must happen after this explicit IO boundary.
  await io();
  const env = publicEnv();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Components cannot set cookies; the proxy refreshes the session instead.
          }
        },
      },
    },
  );
}
