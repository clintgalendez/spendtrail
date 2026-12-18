-- Creates a client, links its first user and stores its credentials in one transaction,
-- so a failed onboarding never leaves a half-configured client behind.
create function public.onboard_client(
  p_name text,
  p_currency text,
  p_user_id uuid,
  p_events_token_hash text,
  p_meta_ad_account_id text default null,
  p_stripe_webhook_secret text default null,
  p_meta_access_token text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_client_id uuid;
begin
  insert into public.clients (name, currency, meta_ad_account_id)
  values (btrim(p_name), p_currency, p_meta_ad_account_id)
  returning id into v_client_id;

  insert into public.client_members (client_id, user_id) values (v_client_id, p_user_id);

  insert into public.client_secrets
    (client_id, events_token_hash, stripe_webhook_secret, meta_access_token)
  values
    (v_client_id, p_events_token_hash, p_stripe_webhook_secret, p_meta_access_token);

  return v_client_id;
end;
$$;

revoke execute on function public.onboard_client from public, anon, authenticated;
grant execute on function public.onboard_client to service_role;
