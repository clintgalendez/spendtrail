"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUserId } from "@/lib/auth";
import { log } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";

// Matches `auth.minimum_password_length` in supabase/config.jsonc.
const passwordSchema = z
  .object({
    password: z.string().min(10, "Use at least 10 characters."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    message: "The passwords do not match.",
    path: ["confirm"],
  });

export type PasswordState = { error?: string } | undefined;

export async function setPassword(
  _prev: PasswordState,
  formData: FormData,
): Promise<PasswordState> {
  const userId = await requireUserId();
  const parsed = passwordSchema.safeParse({
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    log.warn("password update failed", { userId, code: error.code });
    return {
      error:
        error.code === "weak_password"
          ? "Choose a stronger password."
          : "Could not save the password. Try again.",
    };
  }

  redirect("/dashboard");
}
