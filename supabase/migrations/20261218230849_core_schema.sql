-- Core schema. Every row that belongs to a client carries client_id, and row-level
-- security limits signed-in users to the clients they are members of.
-- Writes happen only through the service role (webhooks, syncs, onboarding),
-- so no insert/update/delete policies exist for signed-in users.

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(btrim(name)) between 1 and 120),
  -- ISO 4217 code. Spend and revenue are reported in this single currency.
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  meta_ad_account_id text unique check (meta_ad_account_id ~ '^act_[0-9]+$'),
  created_at timestamptz not null default now()
);

create table public.client_members (
  client_id uuid not null references public.clients on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (client_id, user_id)
);
create index client_members_user_id_idx on public.client_members (user_id);

-- Credentials for verifying inbound webhooks. Never readable by signed-in users.
create table public.client_secrets (
  client_id uuid primary key references public.clients on delete cascade,
  stripe_webhook_secret text check (stripe_webhook_secret like 'whsec_%'),
  -- SHA-256 (hex) of the bearer token the CRM and calendar automations send.
  events_token_hash text unique check (events_token_hash ~ '^[0-9a-f]{64}$')
);

-- One row per ad per day, as reported by the Meta Marketing API.
create table public.ad_insights_daily (
  client_id uuid not null references public.clients on delete cascade,
  ad_id text not null,
  date date not null,
  ad_name text not null,
  campaign_id text not null,
  campaign_name text not null,
  spend_cents bigint not null check (spend_cents >= 0),
  impressions bigint not null default 0 check (impressions >= 0),
  clicks bigint not null default 0 check (clicks >= 0),
  synced_at timestamptz not null default now(),
  primary key (client_id, ad_id, date)
);
create index ad_insights_daily_client_date_idx on public.ad_insights_daily (client_id, date);

-- Emails are stored normalised so leads, calls and payments can be matched.
create domain public.email_address as text
  check (value = lower(btrim(value)) and value ~ '^[^@\s]+@[^@\s]+$');

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients on delete cascade,
  -- The sender's ID (e.g. CRM contact ID), so webhook retries upsert instead of duplicating.
  external_id text not null,
  email public.email_address not null,
  full_name text,
  -- Captured from the ad's URL parameters; null for leads that did not come from an ad.
  ad_id text,
  utm_source text,
  utm_campaign text,
  created_at timestamptz not null,
  unique (client_id, external_id)
);
create index leads_client_email_created_idx on public.leads (client_id, email, created_at desc);
create index leads_client_created_idx on public.leads (client_id, created_at);

create type public.call_status as enum ('booked', 'showed', 'no_show', 'cancelled');

create table public.calls (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients on delete cascade,
  external_id text not null,
  email public.email_address not null,
  booked_at timestamptz not null,
  starts_at timestamptz not null,
  status public.call_status not null default 'booked',
  updated_at timestamptz not null default now(),
  unique (client_id, external_id)
);
create index calls_client_booked_idx on public.calls (client_id, booked_at);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients on delete cascade,
  stripe_charge_id text not null,
  -- Null when Stripe has no email for the charge; such revenue stays unattributed.
  email public.email_address,
  -- Minor units in the client's currency; charges in other currencies are not stored.
  amount_cents bigint not null check (amount_cents > 0),
  refunded_cents bigint not null default 0,
  paid_at timestamptz not null,
  check (refunded_cents between 0 and amount_cents),
  unique (client_id, stripe_charge_id)
);
create index payments_client_paid_idx on public.payments (client_id, paid_at);

-- Privileges: signed-in users may only read; anonymous users get nothing.
-- Row-level security then narrows reads to the user's own clients.
revoke all on
  public.clients, public.client_members, public.client_secrets,
  public.ad_insights_daily, public.leads, public.calls, public.payments
  from anon, authenticated;
grant select on
  public.clients, public.client_members,
  public.ad_insights_daily, public.leads, public.calls, public.payments
  to authenticated;

alter table public.clients enable row level security;
alter table public.client_members enable row level security;
alter table public.client_secrets enable row level security;
alter table public.ad_insights_daily enable row level security;
alter table public.leads enable row level security;
alter table public.calls enable row level security;
alter table public.payments enable row level security;

-- `(select auth.uid())` is evaluated once per statement instead of once per row.
create policy "Members read their memberships" on public.client_members
  for select to authenticated using (user_id = (select auth.uid()));

create policy "Members read their clients" on public.clients
  for select to authenticated
  using (id in (select client_id from public.client_members where user_id = (select auth.uid())));

create policy "Members read their ad insights" on public.ad_insights_daily
  for select to authenticated
  using (client_id in (select client_id from public.client_members where user_id = (select auth.uid())));

create policy "Members read their leads" on public.leads
  for select to authenticated
  using (client_id in (select client_id from public.client_members where user_id = (select auth.uid())));

create policy "Members read their calls" on public.calls
  for select to authenticated
  using (client_id in (select client_id from public.client_members where user_id = (select auth.uid())));

create policy "Members read their payments" on public.payments
  for select to authenticated
  using (client_id in (select client_id from public.client_members where user_id = (select auth.uid())));

-- Ingestion runs as the service role, which bypasses row-level security.
grant all on
  public.clients, public.client_members, public.client_secrets,
  public.ad_insights_daily, public.leads, public.calls, public.payments
  to service_role;
