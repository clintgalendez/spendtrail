# 0002. Tenant isolation with row-level security

- Status: accepted
- Date: 2026-12-19

## Context

Every client must see only their own spend, leads and revenue. If isolation depends on each query remembering a `where client_id = ...`, one missed filter leaks a client's revenue to another client.

## Decision

- Every tenant-owned table has a `client_id`. Users are linked to clients through `client_members` (many-to-many, so an agency user could later be added to several clients).
- Row-level security is enabled on every table. Signed-in users get `select` only, with policies of the form `client_id in (select client_id from client_members where user_id = auth.uid())`. `auth.uid()` is wrapped in a sub-select so Postgres evaluates it once per statement.
- Signed-in users have no insert, update or delete grants. All writes come from webhooks, syncs and onboarding, which run with the service role.
- `anon` has no table privileges at all, so a leaked publishable key exposes nothing.
- Webhook credentials live in `client_secrets`, which has RLS enabled, no policies and no grants for signed-in users.
- Dashboard code still filters by `client_id`, because a user who belongs to several clients must see one at a time. That filter is for scoping; RLS stays the security boundary.

## Consequences

- Integration tests sign in as real users of two clients and assert that each sees zero rows of the other, that secrets are unreadable, and that writes are refused. A deliberately leaky policy makes those tests fail.
- Code that uses the service role (the admin client) bypasses RLS. It is limited to server-only modules for ingestion and onboarding and must take the `client_id` from a verified credential, never from user input.
