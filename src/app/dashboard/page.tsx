import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUserId } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../login/actions";

export const metadata: Metadata = { title: "Dashboard · Spendtrail" };

async function ClientName() {
  await requireUserId();
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("name").order("name").limit(1);
  return <h1 className="text-2xl font-semibold">{data?.[0]?.name ?? "No client yet"}</h1>;
}

export default function DashboardPage() {
  return (
    <main className="mx-auto w-full max-w-6xl p-6">
      <div className="flex items-center justify-between gap-4">
        <Suspense fallback={<h1 className="text-2xl font-semibold">Loading…</h1>}>
          <ClientName />
        </Suspense>
        <form action={signOut}>
          <button type="submit" className="rounded-md border px-3 py-1.5 text-sm">
            Sign out
          </button>
        </form>
      </div>
    </main>
  );
}
