import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in · Spendtrail" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Sign in to Spendtrail</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Your ad spend, leads, calls and revenue in one place.
        </p>
      </div>
      <LoginForm />
    </main>
  );
}
