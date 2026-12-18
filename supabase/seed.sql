-- Synthetic demo data for local development. Every name, email and number here is invented.
-- Dates are relative to today so the dashboard always has recent data.
-- Two clients, one login each (password: spendtrail-demo):
--   owner@harborview.test -> Harborview Dental Studio
--   owner@peakform.test   -> Peakform Coaching

select setseed(0.42);

insert into public.clients (id, name, currency, meta_ad_account_id) values
  ('11111111-1111-4111-8111-111111111111', 'Harborview Dental Studio', 'USD', 'act_1000000001'),
  ('22222222-2222-4222-8222-222222222222', 'Peakform Coaching', 'USD', 'act_1000000002');

-- Demo logins. GoTrue expects empty strings, not nulls, in its token columns.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('spendtrail-demo', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(),
  '', '', '', '', '', '', '', ''
from (values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, 'owner@harborview.test'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid, 'owner@peakform.test')
) as u(id, email);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text,
  jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users
where email in ('owner@harborview.test', 'owner@peakform.test');

insert into public.client_members (client_id, user_id) values
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

-- Ads with different economics, so the "which ads made money" table tells a story:
-- daily budget, cost per lead, share of leads that book, share of shows that buy.
create temporary table seed_ads (
  client_id uuid, ad_id text, ad_name text, campaign_id text, campaign_name text,
  budget_cents int, cpl_cents int, book_rate numeric, close_rate numeric
);
insert into seed_ads values
  ('11111111-1111-4111-8111-111111111111', '120200000000000101', 'Smile makeover video', '120200000000000100', 'Implants | Lead form', 9000, 3500, 0.45, 0.30),
  ('11111111-1111-4111-8111-111111111111', '120200000000000102', 'Before and after carousel', '120200000000000100', 'Implants | Lead form', 7000, 2800, 0.25, 0.12),
  ('11111111-1111-4111-8111-111111111111', '120200000000000201', 'Free consult offer', '120200000000000200', 'Retargeting | Free consult', 3000, 1800, 0.55, 0.35),
  ('11111111-1111-4111-8111-111111111111', '120200000000000202', 'Reminder story', '120200000000000200', 'Retargeting | Free consult', 2000, 2500, 0.20, 0.05),
  ('22222222-2222-4222-8222-222222222222', '120210000000000101', 'Coach intro reel', '120210000000000100', '12-week program | Cold', 12000, 2200, 0.35, 0.25),
  ('22222222-2222-4222-8222-222222222222', '120210000000000102', 'Program walkthrough carousel', '120210000000000100', '12-week program | Cold', 8000, 4000, 0.30, 0.20),
  ('22222222-2222-4222-8222-222222222222', '120210000000000201', 'Webinar invite', '120210000000000200', 'Webinar | Warm', 4000, 900, 0.15, 0.10),
  ('22222222-2222-4222-8222-222222222222', '120210000000000202', 'Last call countdown', '120210000000000200', 'Webinar | Warm', 2500, 1500, 0.10, 0.00);

-- 90 days of spend, up to yesterday (Meta's "last N days" excludes today).
insert into public.ad_insights_daily
  (client_id, ad_id, date, ad_name, campaign_id, campaign_name, spend_cents, impressions, clicks)
select a.client_id, a.ad_id, d.day, a.ad_name, a.campaign_id, a.campaign_name, s.spend,
  s.spend * (50 + floor(random() * 40))::int / 100,
  s.spend * (50 + floor(random() * 40))::int / 100 * (8 + floor(random() * 10))::int / 1000
from seed_ads a
cross join generate_series(current_date - 90, current_date - 1, interval '1 day') as d(day)
cross join lateral (select round(a.budget_cents * (0.7 + random() * 0.6))::bigint as spend) s;

-- Leads from ads: roughly spend / cost-per-lead per ad per day.
insert into public.leads (client_id, external_id, email, full_name, ad_id, utm_source, utm_campaign, created_at)
select i.client_id, 'contact_' || md5(random()::text),
  'lead-' || left(md5(random()::text), 10) || '@example.test', 'Demo Lead',
  i.ad_id, 'facebook', i.campaign_name,
  i.date + make_interval(mins => floor(random() * 1440)::int)
from public.ad_insights_daily i
join seed_ads a using (client_id, ad_id)
cross join lateral generate_series(1, floor(i.spend_cents::numeric / a.cpl_cents + random())::int);

-- Organic and referral leads that did not come from an ad.
insert into public.leads (client_id, external_id, email, full_name, utm_source, created_at)
select c.id, 'contact_' || md5(random()::text),
  'lead-' || left(md5(random()::text), 10) || '@example.test', 'Demo Lead', 'referral',
  d.day + make_interval(mins => floor(random() * 1440)::int)
from public.clients c
cross join generate_series(current_date - 90, current_date - 1, interval '1 day') as d(day)
where random() < 0.6;

-- Calls booked by a share of leads, one to three days later. Past calls get an outcome.
insert into public.calls (client_id, external_id, email, booked_at, starts_at, status)
select l.client_id, 'appt_' || md5(random()::text), l.email, b.booked_at, b.starts_at,
  case
    when b.starts_at > now() then 'booked'
    when b.r < 0.7 then 'showed'
    when b.r < 0.9 then 'no_show'
    else 'cancelled'
  end::public.call_status
from public.leads l
left join seed_ads a using (client_id, ad_id)
cross join lateral (
  select least(now(), l.created_at + make_interval(hours => floor(random() * 48)::int)) as booked_at,
    l.created_at + make_interval(hours => 24 + floor(random() * 72)::int) as starts_at,
    random() as r
) b
where random() < coalesce(a.book_rate, 0.3);

-- Payments from a share of the calls that showed, plus a few refunds.
insert into public.payments (client_id, stripe_charge_id, email, amount_cents, refunded_cents, paid_at)
select p.client_id, 'ch_' || left(md5(random()::text), 24), p.email, p.amount,
  case when random() < 0.05 then p.amount else 0 end, p.paid_at
from (
  select c.client_id, c.email,
    case
      when c.client_id = '11111111-1111-4111-8111-111111111111'
        then (array[150000, 250000, 420000])[1 + floor(random() * 3)::int]
      else (array[99700, 199700])[1 + floor(random() * 2)::int]
    end as amount,
    c.starts_at + make_interval(hours => floor(random() * 30)::int) as paid_at
  from public.calls c
  join lateral (
    select l.ad_id from public.leads l
    where l.client_id = c.client_id and l.email = c.email
    order by l.created_at desc limit 1
  ) lead on true
  left join seed_ads a on a.client_id = c.client_id and a.ad_id = lead.ad_id
  where c.status = 'showed' and random() < coalesce(a.close_rate, 0.2)
) p
where p.paid_at <= now();

-- Payments with no matching lead (e.g. walk-ins), which the dashboard reports as unattributed.
insert into public.payments (client_id, stripe_charge_id, email, amount_cents, paid_at)
select c.id, 'ch_' || left(md5(random()::text), 24),
  'walk-in-' || left(md5(random()::text), 8) || '@example.test', 99700,
  d.day + make_interval(mins => floor(random() * 1440)::int)
from public.clients c
cross join generate_series(current_date - 90, current_date - 1, interval '1 day') as d(day)
where random() < 0.08;

drop table seed_ads;
