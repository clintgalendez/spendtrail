-- Records a Stripe charge from any charge.* event, in any order.
-- Stripe's amount_refunded only ever grows, but an event carries the charge as it was
-- when the event was created. A delayed charge.succeeded can therefore arrive after a
-- refund with amount_refunded = 0, so the stored refund only moves up.
create function public.record_stripe_charge(
  p_client_id uuid,
  p_charge_id text,
  p_amount_cents bigint,
  p_refunded_cents bigint,
  p_paid_at timestamptz,
  -- Optional: a charge without a usable email is kept and reported as unattributed.
  p_email text default null
)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.payments
    (client_id, stripe_charge_id, email, amount_cents, refunded_cents, paid_at)
  values
    (p_client_id, p_charge_id, p_email, p_amount_cents, p_refunded_cents, p_paid_at)
  on conflict (client_id, stripe_charge_id) do update set
    email = coalesce(excluded.email, payments.email),
    amount_cents = excluded.amount_cents,
    refunded_cents = greatest(payments.refunded_cents, excluded.refunded_cents),
    paid_at = excluded.paid_at;
$$;

revoke execute on function public.record_stripe_charge from public, anon, authenticated;
grant execute on function public.record_stripe_charge to service_role;
