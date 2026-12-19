# 0007. No hosted demo; screenshots and a one-command local setup instead

- Status: accepted
- Date: 2026-12-19

## Context

A live demo helps reviewers. GitHub Pages is free but serves static files only. This app renders on the server, authenticates with cookies, receives webhooks and reads a Postgres database, so a static export would not be the real application. The free hosts that could run it (Vercel, a hosted Supabase project) need accounts that were not set up for this project.

## Decision

- No hosted demo for v1.0.0.
- The README shows screenshots of the real dashboard, taken from a production build against the synthetic seed data.
- `npm run setup` gives a working local copy with two demo clients in one command, and the same command runs in CI, so the setup path is tested on every pull request.

## Consequences

- Reviewers need Docker to click through the app themselves.
- Deploying is a configuration step, not a code change: create a Supabase project, `supabase db push`, set the four environment variables in Vercel, and copy the invite template (see `docs/onboarding.md`). The `vercel.json` cron schedule is already in place.
