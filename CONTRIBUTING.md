# Contributing

## Setup

Requirements: Node 24 (see `.nvmrc`) and Docker.

```sh
npm install
npm run setup   # starts local Supabase, applies migrations and seed data, writes .env.local
npm run dev     # http://localhost:3000
```

Demo logins (synthetic data): `owner@harborview.test` and `owner@peakform.test`, password `spendtrail-demo`.

## Checks

CI runs all of these on every pull request; run them before pushing.

| Command                    | What it checks                                                           |
| -------------------------- | ------------------------------------------------------------------------ |
| `npm run lint`             | ESLint (Next.js and TypeScript rules)                                    |
| `npm run format:check`     | Prettier (`npm run format` fixes)                                        |
| `npm run typecheck`        | TypeScript, strict, including generated route types                      |
| `npm test`                 | Unit tests (no I/O)                                                      |
| `npm run test:integration` | Integration tests against the local Supabase stack                       |
| `npm run test:e2e`         | Playwright end-to-end and accessibility tests against a production build |
| `npm run build`            | Production build                                                         |

Database changes:

```sh
npx supabase migration new <name>   # write SQL in the new file
npm run db:reset                    # re-apply all migrations and seed data
npm run db:types                    # regenerate src/lib/database.types.ts (CI fails if it is stale)
```

Migrations are append-only once merged. Every table needs row-level security and a test showing what a member of another client can and cannot see.

## Workflow

1. Open or pick an issue. Each issue has context, scope and acceptance criteria.
2. Branch from `main`: `feat/<issue>-short-name`, `fix/…`, `chore/…`, `docs/…`.
3. Commit in small steps using [Conventional Commits](https://www.conventionalcommits.org/): `feat(scope): …`, `fix: …`, `test: …`, `docs: …`, `ci: …`, `chore: …`.
4. Open a pull request using the template, with `Closes #<issue>`.
5. `main` is protected: CI must pass and review conversations must be resolved. Pull requests are squash-merged.

## Conventions

- Validate input at every trust boundary (webhooks, forms, URL parameters, environment) with zod.
- Money is integer minor units. Never use floating point for amounts.
- Logs are structured JSON via `src/lib/log.ts`. Log IDs, never emails, names or tokens.
- Record decisions that shape the code in `docs/decisions/`.
- All sample data is synthetic; use `.test` email domains.
