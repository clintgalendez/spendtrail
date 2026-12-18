# 0006. Onboarding as a command, with a server-verified invite

- Status: accepted
- Date: 2026-12-19

## Context

Every new client needs the same things: a login, a client record, a membership, a webhook token, and optionally their Stripe signing secret and Meta credentials. Doing that by hand means rows edited in a database console, which is slow and differs from client to client.

## Decision

- **A command, not an admin screen.** `npm run onboard` is the only way clients are created. Onboarding is done by the agency a few times a month; a command is versioned, testable and scriptable (an n8n or CI job can run it), without building and securing an admin UI.
- **One transaction for the database side.** `onboard_client` inserts the client, membership and secrets together. The auth user is created first (the membership needs its ID); if the transaction fails, a user invited by that run is deleted.
- **Secrets from the environment, not flags**, so they do not end up in shell history or the process list.
- **Invite links verified on the server.** The email links to `/auth/confirm?token_hash=…`, which calls `verifyOtp` server-side and sets cookies, instead of Supabase's default fragment-based link that only a browser client can read. Redirect targets are limited to same-origin paths.
- **No public sign-up** (disabled in Supabase config), so the only way in is an invite.

## Consequences

- No self-service onboarding. An admin UI could later call the same `onboardClient` function.
- Hosted environments need the invite template copied into the Supabase dashboard; `docs/onboarding.md` says so.
- Existing users are found by listing up to 1,000 auth users, which is fine at agency scale and marked as a shortcut in the code.
