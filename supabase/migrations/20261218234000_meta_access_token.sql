-- Token for reading a client's Meta ad account (a system user token from the client's
-- Business Manager, granted read access to that ad account). Same visibility rules as
-- the other secrets: service role only.
alter table public.client_secrets
  add column meta_access_token text check (length(meta_access_token) > 20);

comment on table public.client_secrets is
  'Per-client credentials: webhook secrets and the Meta read token. Service role only.';
