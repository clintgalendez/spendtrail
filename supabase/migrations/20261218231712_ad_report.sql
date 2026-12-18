-- Per-ad attribution report for one client and an inclusive UTC date range.
--
-- Attribution (see docs/decisions/0004-last-touch-attribution-by-email.md):
--   * A lead belongs to the ad in its `ad_id` (captured from the ad's URL parameters).
--   * A call or payment belongs to the most recent lead with the same email, for the
--     same client, created at or before the call was booked / the payment was made.
--   * Anything without such a lead, or whose lead has no ad, lands in the row with a
--     null ad_id ("unattributed").
-- Each metric is counted by its own event date: spend by insight date, leads by
-- created_at, calls by booked_at, payments by paid_at.
--
-- SECURITY INVOKER: row-level security applies, so a non-member gets an empty report.

create function public.ad_report(p_client_id uuid, p_from date, p_to date)
returns table (
  ad_id text,
  ad_name text,
  campaign_name text,
  spend_cents bigint,
  leads bigint,
  calls_booked bigint,
  calls_showed bigint,
  sales bigint,
  revenue_cents bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with bounds as (
    select p_from::timestamp at time zone 'UTC' as from_ts,
      (p_to + 1)::timestamp at time zone 'UTC' as to_ts
  ),
  spend as (
    select i.ad_id, sum(i.spend_cents)::bigint as spend_cents
    from public.ad_insights_daily i
    where i.client_id = p_client_id and i.date between p_from and p_to
    group by i.ad_id
  ),
  -- Ads get renamed; show the most recent name Meta reported.
  names as (
    select distinct on (i.ad_id) i.ad_id, i.ad_name, i.campaign_name
    from public.ad_insights_daily i
    where i.client_id = p_client_id
    order by i.ad_id, i.date desc
  ),
  lead_counts as (
    select l.ad_id, count(*) as leads
    from public.leads l, bounds b
    where l.client_id = p_client_id and l.created_at >= b.from_ts and l.created_at < b.to_ts
    group by l.ad_id
  ),
  call_counts as (
    select src.ad_id,
      count(*) as calls_booked,
      count(*) filter (where c.status = 'showed') as calls_showed
    from public.calls c
    cross join bounds b
    left join lateral (
      select l.ad_id from public.leads l
      where l.client_id = c.client_id and l.email = c.email and l.created_at <= c.booked_at
      order by l.created_at desc
      limit 1
    ) src on true
    where c.client_id = p_client_id and c.booked_at >= b.from_ts and c.booked_at < b.to_ts
    group by src.ad_id
  ),
  payment_sums as (
    select src.ad_id,
      -- A fully refunded payment is not a sale.
      count(*) filter (where p.refunded_cents < p.amount_cents) as sales,
      sum(p.amount_cents - p.refunded_cents)::bigint as revenue_cents
    from public.payments p
    cross join bounds b
    left join lateral (
      select l.ad_id from public.leads l
      where l.client_id = p.client_id and l.email = p.email and l.created_at <= p.paid_at
      order by l.created_at desc
      limit 1
    ) src on true
    where p.client_id = p_client_id and p.paid_at >= b.from_ts and p.paid_at < b.to_ts
    group by src.ad_id
  ),
  -- UNION treats nulls as equal, so all unattributed activity collapses into one key.
  keys as (
    select s.ad_id from spend s
    union select lc.ad_id from lead_counts lc
    union select cc.ad_id from call_counts cc
    union select ps.ad_id from payment_sums ps
  )
  select k.ad_id, n.ad_name, n.campaign_name,
    coalesce(s.spend_cents, 0),
    coalesce(lc.leads, 0),
    coalesce(cc.calls_booked, 0),
    coalesce(cc.calls_showed, 0),
    coalesce(ps.sales, 0),
    coalesce(ps.revenue_cents, 0)
  from keys k
  left join names n on n.ad_id = k.ad_id
  left join spend s on s.ad_id is not distinct from k.ad_id
  left join lead_counts lc on lc.ad_id is not distinct from k.ad_id
  left join call_counts cc on cc.ad_id is not distinct from k.ad_id
  left join payment_sums ps on ps.ad_id is not distinct from k.ad_id
  order by k.ad_id is null, coalesce(ps.revenue_cents, 0) desc, coalesce(s.spend_cents, 0) desc, k.ad_id
$$;

revoke execute on function public.ad_report(uuid, date, date) from public, anon;
grant execute on function public.ad_report(uuid, date, date) to authenticated, service_role;
