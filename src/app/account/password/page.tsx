import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUserId } from "@/lib/auth";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Choose a password · Spendtrail" };

async function SignedInForm() {
  await requireUserId();
  return <PasswordForm />;
}

export default function PasswordPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Choose a password</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          You will use it with your email address to sign in.
        </p>
      </div>
      <Suspense>
        <SignedInForm />
      </Suspense>
    </main>
  );
}
