# 0001. Next.js App Router and Supabase

- Status: accepted
- Date: 2026-12-19

## Context

The product is a client-facing reporting dashboard fed by webhooks and scheduled syncs from ad, payment, CRM and calendar tools. It needs a UI, HTTP endpoints for webhooks, a relational store for joining spend to revenue, and login. The team that would own it already runs Next.js on Vercel with Supabase.

## Decision

- **Next.js (App Router)** for both the dashboard and the webhook/cron endpoints (route handlers). One deployable, one language, and server components can query the database directly without an extra API layer.
- **Supabase** for Postgres, Auth and row-level security. Attribution is a join-and-aggregate problem, which SQL does well, and RLS lets the database enforce tenant isolation (see [0002](0002-tenant-isolation-with-row-level-security.md)).
- **Supabase CLI local stack** for development and CI, so tests run against the same Postgres, Auth and PostgREST as production instead of mocks.
- Current stable versions at the time of writing: Next.js 16, React 19, TypeScript 6 (the newest major supported by `eslint-config-next`), Node 24 LTS.

## Consequences

- Docker is required for local development and the integration test job.
- No separate backend service to deploy or keep in sync. If ingestion volume grows past what route handlers comfortably process, the webhook handlers can move to a queue without changing the schema.
