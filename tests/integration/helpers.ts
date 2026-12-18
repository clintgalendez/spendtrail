import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run \`npm run setup\` first.`);
  return value;
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

export function adminClient(): SupabaseClient<Database> {
  return createClient<Database>(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("SUPABASE_SECRET_KEY"),
    noSession,
  );
}

export function anonClient(): SupabaseClient<Database> {
  return createClient<Database>(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    noSession,
  );
}

export type Tenant = {
  clientId: string;
  userId: string;
  /** A Supabase client signed in as the tenant's user, so row-level security applies. */
  user: SupabaseClient<Database>;
  cleanup: () => Promise<void>;
};

/** Creates a client, a confirmed user and their membership, isolated from other tests. */
export async function createTenant(admin = adminClient()): Promise<Tenant> {
  const suffix = randomUUID();
  const { data: client, error: clientError } = await admin
    .from("clients")
    .insert({ name: `Test client ${suffix}` })
    .select("id")
    .single();
  if (clientError) throw clientError;

  const email = `user-${suffix}@example.test`;
  const password = `pw-${suffix}`;
  const { data: created, error: userError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (userError) throw userError;
  const userId = created.user.id;

  const { error: memberError } = await admin
    .from("client_members")
    .insert({ client_id: client.id, user_id: userId });
  if (memberError) throw memberError;

  const user = anonClient();
  const { error: signInError } = await user.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;

  return {
    clientId: client.id,
    userId,
    user,
    cleanup: async () => {
      await admin.from("clients").delete().eq("id", client.id);
      await admin.auth.admin.deleteUser(userId);
    },
  };
}
