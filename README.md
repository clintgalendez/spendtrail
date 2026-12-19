# Spendtrail

[![CI](https://github.com/clintgalendez/spendtrail/actions/workflows/ci.yml/badge.svg)](https://github.com/clintgalendez/spendtrail/actions/workflows/ci.yml)

A multi-tenant reporting dashboard for businesses that run paid ads. Each client signs in and sees, in one place, what they spent on Meta ads, which leads, booked calls and sales each ad produced, and what came back as revenue.

## The problem

A business running ads wants to know one thing: **is it working?** The answer is usually spread across several tools. Spend lives in Meta Ads Manager, leads in the CRM, bookings in a calendar tool, payments in Stripe. Joining them by hand in a spreadsheet every week is slow, error-prone and different for every client.

Spendtrail pulls those sources into one Postgres database and joins them per ad:

- **Spend** from the Meta Marketing API, synced daily.
- **Leads and calls** from CRM and calendar automations, through a signed webhook (any tool that can POST JSON: a CRM workflow, n8n, Make, Zapier).
- **Revenue and refunds** from each client's own Stripe account, through verified Stripe webhooks.
- **Attribution:** each call and payment is credited to the ad behind the person's most recent lead (last touch, matched by email). Anything that cannot be traced is shown as "Unattributed", so the totals still match Stripe.

Every client is onboarded the same way with one command, and the database makes sure each client only ever sees their own data.

![Dashboard for a synthetic demo client: KPI tiles and a per-ad table of spend, leads, calls, sales, revenue and return on ad spend](docs/images/dashboard.png)

<details>
<summary>Phone and dark mode</summary>

<img src="docs/images/dashboard-mobile.png" alt="The same dashboard on a phone-sized screen, with tiles in two columns" width="300">
<img src="docs/images/dashboard-dark.png" alt="The dashboard in dark mode" width="600">

</details>

All names, emails and numbers in the screenshots are synthetic seed data.

## Tech stack

| Layer          | Choice                                                                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| App            | [Next.js 16](https://nextjs.org) App Router (Server Components, Server Actions, Route Handlers, Cache Components), React 19, TypeScript 6 strict |
| Styling        | Tailwind CSS 4                                                                                                                                   |
| Database, auth | [Supabase](https://supabase.com): Postgres 17 with row-level security, Supabase Auth via `@supabase/ssr` cookies                                 |
| Integrations   | Meta Marketing API (Graph API v26.0), Stripe webhooks (`stripe` SDK), generic CRM/calendar webhook                                               |
| Validation     | zod 4 at every trust boundary (env, forms, URL parameters, webhooks, external API responses)                                                     |
| Testing        | Vitest (unit and integration against a real local Supabase), Playwright and axe-core (end-to-end and accessibility)                              |
| Tooling        | ESLint, Prettier, GitHub Actions, Dependabot, Supabase CLI                                                                                       |
| Hosting target | Vercel (with Vercel Cron) and a hosted Supabase project                                                                                          |

## Architecture

```mermaid
flowchart LR
  subgraph Sources["Client's tools"]
    Meta["Meta Marketing API"]
    Stripe["Stripe account"]
    CRM["CRM / calendar<br/>(or n8n, Make, Zapier)"]
  end

  subgraph Ingest["Ingestion: Next.js route handlers"]
    Cron["GET /api/cron/meta-sync<br/>bearer CRON_SECRET"]
    StripeHook["POST /api/webhooks/stripe/:clientId<br/>Stripe signature"]
    EventsHook["POST /api/webhooks/events<br/>per-client bearer token"]
    Onboard["npm run onboard"]
  end

  subgraph DB["Supabase Postgres"]
    Tables[("clients, members, secrets,<br/>ad_insights_daily, leads,<br/>calls, payments")]
    Report["ad_report()<br/>last-touch attribution"]
  end

  subgraph UI["Dashboard: Next.js"]
    Dashboard["/dashboard<br/>Server Components"]
  end

  Scheduler["Vercel Cron"] -. "daily" .-> Cron
  Meta -- "7-day window" --> Cron
  Stripe --> StripeHook
  CRM --> EventsHook
  Cron -- "service role upsert" --> Tables
  StripeHook -- "service role upsert" --> Tables
  EventsHook -- "service role upsert" --> Tables
  Onboard -- "one transaction" --> Tables
  Tables --> Report
  Report -- "user's session,<br/>RLS applies" --> Dashboard
  Dashboard -- "proxy.ts refreshes<br/>the session cookie" --> Browser["Client's browser"]
```

**How the pieces fit:**

- **Two ways into the database.** Ingestion (webhooks, the Meta sync, onboarding) runs server-side with the service role and takes the client ID from a verified credential, never from the request body. The dashboard queries as the signed-in user, so Postgres row-level security decides what they can see ([ADR 0002](docs/decisions/0002-tenant-isolation-with-row-level-security.md)).
- **Attribution is SQL at query time.** `ad_report(client, from, to)` joins spend, leads, calls and payments per ad. Late or corrected data is reflected without a backfill job ([ADR 0004](docs/decisions/0004-last-touch-attribution-by-email.md)).
- **Every write is idempotent.** Webhooks upsert on the sender's IDs, the Meta sync upserts on `(client, ad, date)`, and Stripe refunds only ever increase. Retries and out-of-order deliveries converge on the same state.
- **Money is integer cents**, one reporting currency per client ([ADR 0003](docs/decisions/0003-money-in-minor-units-single-currency.md)).

Decisions and their reasoning are recorded in [`docs/decisions/`](docs/decisions/). Webhook contracts are in [`docs/webhooks.md`](docs/webhooks.md) and client setup in [`docs/onboarding.md`](docs/onboarding.md).

## Quick start

Requirements: **Node 24** and **Docker** (for the local Supabase stack).

```sh
git clone https://github.com/clintgalendez/spendtrail.git
cd spendtrail
npm ci
npm run setup    # starts local Supabase, applies migrations and seed data, writes .env.local
npm run dev      # http://localhost:3000
```

Sign in with one of the synthetic demo clients (password `spendtrail-demo`):

- `owner@harborview.test`, a dental studio
- `owner@peakform.test`, a coaching business

Each sees only their own client. Supabase Studio runs at http://127.0.0.1:54323, and outgoing email (invites) lands in Mailpit at http://127.0.0.1:54324.

### Try the integrations locally

Onboard a new client. The command prints a webhook token and the endpoint URLs, and sends an invite email to Mailpit:

```sh
npm run onboard -- --name "Northwind Physio" --email owner@northwind.test
```

Send it a lead with the printed token:

```sh
curl -X POST http://localhost:3000/api/webhooks/events \
  -H "Authorization: Bearer <token from onboard>" \
  -H "Content-Type: application/json" \
  -d '{"type":"lead.created","id":"contact_1","email":"jane@example.test","created_at":"2026-12-01T10:00:00Z","ad_id":"120200000000000101"}'
```

Stripe events can be forwarded with the Stripe CLI (`stripe listen --forward-to …`), as described in [`docs/webhooks.md`](docs/webhooks.md).

## Tests

| Command                                                                      | What runs                                                                                                                                                       |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                                                                   | Unit tests: parsing, money conversion, metrics, formatting, token handling, URL parameters. No I/O.                                                             |
| `npm run test:integration`                                                   | Integration tests against the local Supabase stack: row-level security, the attribution report, all webhooks, the Meta sync, onboarding.                        |
| `npm run test:e2e`                                                           | Playwright against a production build: login, redirects, dashboard numbers, tenant isolation, phone layout, and axe accessibility scans in light and dark mode. |
| `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run build` | Static checks and the production build.                                                                                                                         |

Integration and end-to-end tests need `npm run setup` first. CI runs every one of these on each pull request in three jobs ([`ci.yml`](.github/workflows/ci.yml)), using the same `npm run setup` a developer runs. CI also fails if the generated database types drift from the migrations.

Several tests were checked by deliberately breaking the code they guard (a leaky RLS policy, first-touch attribution, overwriting Stripe refunds, loading another client's data from the URL) and confirming they fail.

## Project structure

```
.
├── src/
│   ├── app/
│   │   ├── dashboard/            KPI tiles, per-ad table, range and client selection
│   │   ├── login/                Sign-in form and server actions
│   │   ├── account/password/     Set-password page for invited users
│   │   ├── auth/confirm/         Server-side verification of emailed invite links
│   │   └── api/
│   │       ├── webhooks/events/            CRM and calendar events (bearer token)
│   │       ├── webhooks/stripe/[clientId]/ Stripe charges and refunds (signature)
│   │       └── cron/meta-sync/             Daily Meta spend sync (cron secret)
│   ├── lib/
│   │   ├── ingest/               Event and Stripe ingestion logic
│   │   ├── meta/                 Meta insights client and sync
│   │   ├── supabase/             Server (user session) and admin (service role) clients
│   │   ├── report.ts             Attribution report fetch and derived metrics
│   │   ├── onboarding.ts         Repeatable client setup
│   │   ├── env.ts, log.ts        Validated configuration, structured logging
│   │   └── database.types.ts     Generated from the schema
│   ├── proxy.ts                  Session refresh and optimistic redirects
│   └── instrumentation.ts        Structured logging of unhandled server errors
├── supabase/
│   ├── migrations/               Schema, RLS policies and SQL functions
│   ├── seed.sql                  Synthetic demo data
│   └── templates/                Invite email
├── tests/integration/            Vitest tests against the local Supabase stack
├── e2e/                          Playwright end-to-end and accessibility tests
├── scripts/                      setup.sh, onboard.ts
└── docs/                         Decisions, webhook contracts, onboarding, screenshots
```

## Skills demonstrated

| Skill                                                   | Where to look                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full-stack Next.js (App Router)                         | [`src/app/dashboard/page.tsx`](src/app/dashboard/page.tsx), [`src/app/login/actions.ts`](src/app/login/actions.ts), [`src/proxy.ts`](src/proxy.ts); [#17](https://github.com/clintgalendez/spendtrail/pull/17), [#22](https://github.com/clintgalendez/spendtrail/pull/22)                                                                                            |
| Supabase: auth, Postgres, row-level security            | [`core_schema.sql`](supabase/migrations/20261218230849_core_schema.sql), [`tests/integration/rls.test.ts`](tests/integration/rls.test.ts); [#15](https://github.com/clintgalendez/spendtrail/pull/15)                                                                                                                                                                 |
| Multi-tenant isolation                                  | [ADR 0002](docs/decisions/0002-tenant-isolation-with-row-level-security.md), [`e2e/dashboard.spec.ts`](e2e/dashboard.spec.ts); [#15](https://github.com/clintgalendez/spendtrail/pull/15), [#22](https://github.com/clintgalendez/spendtrail/pull/22)                                                                                                                 |
| Reporting and attribution in SQL                        | [`ad_report.sql`](supabase/migrations/20261218231712_ad_report.sql), [`tests/integration/ad-report.test.ts`](tests/integration/ad-report.test.ts), [ADR 0004](docs/decisions/0004-last-touch-attribution-by-email.md); [#18](https://github.com/clintgalendez/spendtrail/pull/18)                                                                                     |
| Stripe webhooks (signatures, retries, ordering)         | [`src/lib/ingest/stripe.ts`](src/lib/ingest/stripe.ts), [`record_stripe_charge.sql`](supabase/migrations/20261218233358_record_stripe_charge.sql); [#20](https://github.com/clintgalendez/spendtrail/pull/20)                                                                                                                                                         |
| CRM and calendar webhooks, automation-platform friendly | [`src/app/api/webhooks/events/route.ts`](src/app/api/webhooks/events/route.ts), [`docs/webhooks.md`](docs/webhooks.md); [#19](https://github.com/clintgalendez/spendtrail/pull/19)                                                                                                                                                                                    |
| Meta Marketing API integration                          | [`src/lib/meta/insights.ts`](src/lib/meta/insights.ts), [`src/lib/meta/sync.ts`](src/lib/meta/sync.ts), [ADR 0005](docs/decisions/0005-scheduled-meta-sync-with-trailing-window.md); [#21](https://github.com/clintgalendez/spendtrail/pull/21)                                                                                                                       |
| Repeatable client onboarding                            | [`scripts/onboard.ts`](scripts/onboard.ts), [`src/lib/onboarding.ts`](src/lib/onboarding.ts), [`docs/onboarding.md`](docs/onboarding.md); [#23](https://github.com/clintgalendez/spendtrail/pull/23)                                                                                                                                                                  |
| Testing strategy                                        | [`tests/integration/`](tests/integration/), [`e2e/`](e2e/), [`vitest.config.mts`](vitest.config.mts), [`playwright.config.ts`](playwright.config.ts); [#14](https://github.com/clintgalendez/spendtrail/pull/14), [#25](https://github.com/clintgalendez/spendtrail/pull/25)                                                                                          |
| CI/CD                                                   | [`.github/workflows/ci.yml`](.github/workflows/ci.yml), [`.github/dependabot.yml`](.github/dependabot.yml); [#14](https://github.com/clintgalendez/spendtrail/pull/14), [#24](https://github.com/clintgalendez/spendtrail/pull/24)                                                                                                                                    |
| Security                                                | Hashed webhook tokens ([`src/lib/tokens.ts`](src/lib/tokens.ts)), constant-time cron auth ([`route.ts`](src/app/api/cron/meta-sync/route.ts)), same-origin redirects ([`auth/confirm`](src/app/auth/confirm/route.ts)), no account enumeration ([`login/actions.ts`](src/app/login/actions.ts)), `server-only` admin client ([`admin.ts`](src/lib/supabase/admin.ts)) |
| Accessibility                                           | [`e2e/accessibility.spec.ts`](e2e/accessibility.spec.ts), [`ad-table.tsx`](src/app/dashboard/ad-table.tsx), [`login-form.tsx`](src/app/login/login-form.tsx); [#25](https://github.com/clintgalendez/spendtrail/pull/25)                                                                                                                                              |
| Validation, typing, configuration                       | [`src/lib/env.ts`](src/lib/env.ts), [`src/lib/ingest/events.ts`](src/lib/ingest/events.ts), [`src/lib/database.types.ts`](src/lib/database.types.ts), [`.env.example`](.env.example); [#16](https://github.com/clintgalendez/spendtrail/pull/16)                                                                                                                      |
| Observability                                           | [`src/lib/log.ts`](src/lib/log.ts), [`src/instrumentation.ts`](src/instrumentation.ts); [#16](https://github.com/clintgalendez/spendtrail/pull/16), [#19](https://github.com/clintgalendez/spendtrail/pull/19)                                                                                                                                                        |
| Working through issues and review                       | [Closed issues](https://github.com/clintgalendez/spendtrail/issues?q=is%3Aissue+is%3Aclosed), [merged pull requests](https://github.com/clintgalendez/spendtrail/pulls?q=is%3Apr+is%3Amerged), [ADRs](docs/decisions/)                                                                                                                                                |

## Trade-offs

- **Last-touch attribution by email.** Simple to explain and to check by hand. It under-credits ads that start a journey, and payments made with a different email than the form end up unattributed ([ADR 0004](docs/decisions/0004-last-touch-attribution-by-email.md)).
- **Pull-based Meta sync, once a day.** Meta has no spend webhook. Numbers lag by up to a day, and corrections older than the seven-day window are not picked up ([ADR 0005](docs/decisions/0005-scheduled-meta-sync-with-trailing-window.md)).
- **One currency per client, UTC dates.** No FX conversion; ad account time zones are ignored ([ADR 0003](docs/decisions/0003-money-in-minor-units-single-currency.md)).
- **Generic events webhook instead of per-CRM integrations.** One contract any automation tool can send keeps setup identical for every client, at the cost of a mapping step in the client's automation.
- **Onboarding is a command, not an admin screen.** Versioned, tested and scriptable, but not self-service ([ADR 0006](docs/decisions/0006-onboarding-as-a-command.md)).
- **Credentials in a service-role-only table.** Protected by RLS and the service-role boundary, not encrypted at rest; Supabase Vault would add that without changing callers.
- **No hosted demo.** The app needs a server and a database; screenshots and a one-command local setup stand in ([ADR 0007](docs/decisions/0007-no-hosted-demo.md)).

## What I would build next

1. **More ad and revenue sources:** Google Ads and TikTok spend behind the same `ad_insights_daily` shape, and Whop or CRM-recorded payments alongside Stripe.
2. **A trend view:** daily spend and revenue as two aligned charts (not a dual axis), and a cohort view of revenue eventually produced by each period's leads.
3. **Built-in booking:** a calendar with reminders that writes calls directly, instead of receiving them from an external tool.
4. **Automations on top of the data:** alerts when an ad's cost per lead jumps or a webhook source goes quiet, and a weekly AI-written summary for each client, generated from `ad_report` rows.
5. **Operational hardening:** a queue for webhook processing at higher volume, per-client sync status on the dashboard, and secrets in Supabase Vault.

## Contributing and license

See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow and checks, and [CHANGELOG.md](CHANGELOG.md) for releases. Licensed under the [MIT License](LICENSE).
