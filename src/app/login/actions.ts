"use server";

import { redirect } from "next/navigation";
import { log } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";
import { credentialsSchema, type LoginState } from "./schema";

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const parsed = credentialsSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    log.warn("sign-in failed", { code: error.code, status: error.status });
    // Same message for unknown email and wrong password, so accounts cannot be enumerated.
    return { error: "Incorrect email or password.", email };
  }

  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
