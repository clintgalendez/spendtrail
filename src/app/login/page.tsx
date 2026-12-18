import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in · Spendtrail" };

async function LinkNotice({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { link } = await searchParams;
  if (link !== "expired") return null;
  return (
    <p role="status" className="rounded-md border border-zinc-300 p-3 text-sm dark:border-zinc-700">
      That sign-in link has expired or was already used. Sign in below, or ask your account manager
      for a new invite.
    </p>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Sign in to Spendtrail</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Your ad spend, leads, calls and revenue in one place.
        </p>
      </div>
      <Suspense>
        <LinkNotice searchParams={searchParams} />
      </Suspense>
      <LoginForm />
    </main>
  );
}
