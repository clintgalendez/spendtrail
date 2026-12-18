import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUserId } from "@/lib/auth";
import { lastNDays } from "@/lib/dates";
import { fetchAdReport, sumRows } from "@/lib/report";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../login/actions";
import { AdTable } from "./ad-table";
import { KpiTiles } from "./kpi-tiles";
import { dashboardHref, parseRange, pickClient, RANGES } from "./params";

export const metadata: Metadata = { title: "Dashboard · Spendtrail" };

const pill =
  "rounded-md px-3 py-1.5 text-sm aria-[current=page]:bg-zinc-900 aria-[current=page]:text-white dark:aria-[current=page]:bg-zinc-100 dark:aria-[current=page]:text-zinc-900";
const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";

async function Dashboard({
  searchParams,
}: {
  searchParams: PageProps<"/dashboard">["searchParams"];
}) {
  await requireUserId();
  const params = await searchParams;
  const supabase = await createClient();

  // Row-level security limits this to the clients the user belongs to.
  const { data: clients, error } = await supabase
    .from("clients")
    .select("id, name, currency")
    .order("name");
  if (error) throw error;

  const client = pickClient(clients, params);
  if (!client) {
    return (
      <p className="mt-6 text-zinc-600 dark:text-zinc-400">
        Your account is not linked to a client yet. Ask your account manager to finish onboarding.
      </p>
    );
  }

  const range = parseRange(params);
  const rows = await fetchAdReport(supabase, client.id, lastNDays(range));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{client.name}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Last {range} days, through yesterday (UTC)
          </p>
        </div>
        <nav aria-label="Date range" className="flex gap-1">
          {RANGES.map((r) => (
            <Link
              key={r}
              href={dashboardHref(r, client.id)}
              aria-current={r === range ? "page" : undefined}
              className={`${pill} ${focus}`}
            >
              {r} days
            </Link>
          ))}
        </nav>
      </div>

      {clients.length > 1 && (
        <nav aria-label="Client" className="mt-4 flex flex-wrap gap-1">
          {clients.map((c) => (
            <Link
              key={c.id}
              href={dashboardHref(range, c.id)}
              aria-current={c.id === client.id ? "page" : undefined}
              className={`${pill} ${focus} border border-zinc-200 dark:border-zinc-800`}
            >
              {c.name}
            </Link>
          ))}
        </nav>
      )}

      <section aria-label="Summary" className="mt-6">
        <KpiTiles totals={sumRows(rows)} currency={client.currency} />
      </section>

      <section className="mt-8">
        {rows.length === 0 ? (
          <p className="text-zinc-600 dark:text-zinc-400">
            No ad spend, leads or sales in this period yet.
          </p>
        ) : (
          <AdTable rows={rows} currency={client.currency} caption="Which ads made money" />
        )}
      </section>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite">
      <p className="sr-only">Loading your dashboard…</p>
      <div className="h-8 w-64 animate-pulse rounded bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-800" />
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div
            key={i}
            className="h-20 animate-pulse rounded-lg bg-zinc-100 motion-reduce:animate-none dark:bg-zinc-900"
          />
        ))}
      </div>
    </div>
  );
}

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
      <header className="mb-6 flex items-center justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <span className="font-semibold">Spendtrail</span>
        <form action={signOut}>
          <button type="submit" className={`rounded-md border px-3 py-1.5 text-sm ${focus}`}>
            Sign out
          </button>
        </form>
      </header>
      <main>
        <Suspense fallback={<DashboardSkeleton />}>
          <Dashboard searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
