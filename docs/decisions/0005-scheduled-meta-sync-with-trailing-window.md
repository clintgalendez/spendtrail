# 0005. Scheduled Meta spend sync with a trailing window

- Status: accepted
- Date: 2026-12-19

## Context

Spend comes from the Meta Marketing API. Meta has no webhook for spend, keeps revising the last few days' numbers (late conversions, invalid-click credits), and rate-limits per ad account.

## Decision

- **Pull once a day** from a cron route (`GET /api/cron/meta-sync`, scheduled in `vercel.json`, authenticated with `CRON_SECRET` as a bearer token, compared in constant time). Any scheduler that can send a header (n8n, GitHub Actions) can call it instead.
- **Re-fetch a trailing 7-day window** ending yesterday (UTC), and upsert on `(client_id, ad_id, date)`. Revised numbers overwrite old ones; reruns are harmless. Today is excluded because it is still moving.
- **Ad-level, daily rows** (`level=ad`, `time_increment=1`). Ad is the grain the attribution report needs, and daily rows let the dashboard use any date range without another API call.
- **Pinned Graph API version** (`v26.0`) in one constant, so upgrades are a deliberate change with a test run.
- **Per-client tokens** stored in `client_secrets.meta_access_token`: a system user token from the client's own Business Manager with read access to their ad account. Service role only, like the other secrets.
- **One client's failure does not stop the others.** Errors are logged with the client ID and Meta's error code, and the route returns 500 if any client failed, so the scheduler's run history shows it.

## Consequences

- Numbers on the dashboard lag by up to a day. Clients asking for intraday spend would need a more frequent schedule and a check of the account's rate-limit headers.
- Changes older than 7 days are not picked up. A manual backfill (same function, wider window) would cover a one-off correction.
- Sequential per-client syncing is fine for tens of clients. At hundreds, the cron would enqueue one job per client instead of looping inside one request.
- Tokens are stored as plain text protected by row-level security and the service-role boundary. With a hosted Supabase project, moving them to Supabase Vault would add encryption at rest with no schema change for callers.
