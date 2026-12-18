#!/usr/bin/env bash
# One-command local setup: start the Supabase stack (migrations and seed data are
# applied on first start) and write .env.local from the running stack.
# Extra arguments are passed to `supabase start`, e.g. `npm run setup -- -x studio`.
set -euo pipefail
cd "$(dirname "$0")/.."

if ! docker info >/dev/null 2>&1; then
  echo "Docker is not running. Start Docker, then run 'npm run setup' again." >&2
  exit 1
fi

npx supabase start "$@"

if [ -f .env.local ]; then
  echo ".env.local already exists; leaving it unchanged."
else
  status="$(npx supabase status -o env)"
  value() { printf '%s\n' "$status" | sed -n "s/^$1=\"\{0,1\}\([^\"]*\)\"\{0,1\}\$/\1/p"; }
  sed \
    -e "s|^NEXT_PUBLIC_SUPABASE_URL=.*|NEXT_PUBLIC_SUPABASE_URL=$(value API_URL)|" \
    -e "s|^NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=.*|NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$(value PUBLISHABLE_KEY)|" \
    -e "s|^SUPABASE_SECRET_KEY=.*|SUPABASE_SECRET_KEY=$(value SECRET_KEY)|" \
    .env.example > .env.local
  echo "Wrote .env.local for the local Supabase stack."
fi

echo "Ready. Run 'npm run dev' and open http://localhost:3000"
