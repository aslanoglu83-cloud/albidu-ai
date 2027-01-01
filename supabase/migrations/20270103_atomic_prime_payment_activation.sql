-- Atomic, service-role-only activation of a verified iyzico Checkout Form payment.
-- The caller MUST retrieve the token from iyzico first and pass the returned values.
-- Never call this function from browser/client roles.

alter table public.payment_orders
  add column if not exists provider_token text,
  add column if not exists provider_payment_id text,
  add column if not exists verified_at timestamptz;

create unique index if not exists payment_orders_provider_token_uidx
  on public.payment_orders(provider, provider_token)
  where provider_token is not null;

create unique index if not exists payment_orders_provider_payment_uidx
  on public.payment_orders(provider, provider_payment_id)
  where provider_payment_id is not null;

create or replace function public.albidu_apply_verified_prime_payment(
  p_order_id uuid,
  p_provider_payment_id text,
  p_paid_amount_minor bigint,
  p_currency text,
  p_provider_status text,
  p_fraud_status integer
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_order public.payment_orders%rowtype;
  v_plan public.payment_plan_catalog%rowtype;
  v_existing public.prime_subscriptions%rowtype;
  v_now timestamptz := now();
  v_period_start timestamptz;
  v_period_end timestamptz;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'PAYMENT_SERVICE_ROLE_REQUIRED' using errcode = '42501';
  end if;

  if p_order_id is null
    or p_provider_payment_id is null
    or length(p_provider_payment_id) not between 1 and 200
    or p_paid_amount_minor is null
    or p_currency is null
    or p_provider_status is null
    or p_fraud_status is null then
    raise exception 'PAYMENT_VERIFICATION_FIELDS_MISSING' using errcode = '22023';
  end if;

  select * into v_order
  from public.payment_orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'PAYMENT_ORDER_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_order.status = 'paid' then
    if v_order.provider_payment_id = p_provider_payment_id then
      return jsonb_build_object('applied', false, 'already_applied', true, 'order_id', v_order.id);
    end if;
    raise exception 'PAYMENT_ORDER_ALREADY_PAID' using errcode = '23505';
  end if;

  if v_order.status not in ('created', 'pending') then
    raise exception 'PAYMENT_ORDER_NOT_PAYABLE' using errcode = '22023';
  end if;

  if v_order.provider <> 'iyzico'
    or v_order.currency <> 'TRY'
    or upper(p_currency) <> v_order.currency
    or p_paid_amount_minor <> v_order.amount_minor then
    raise exception 'PAYMENT_AMOUNT_OR_CURRENCY_MISMATCH' using errcode = '22023';
  end if;

  if lower(p_provider_status) <> 'success' or p_fraud_status <> 1 then
    raise exception 'PAYMENT_NOT_APPROVED' using errcode = '22023';
  end if;

  select * into v_plan
  from public.payment_plan_catalog
  where plan_id = v_order.plan_id;

  if not found then
    raise exception 'PAYMENT_PLAN_NOT_FOUND' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.payment_orders
    where provider = v_order.provider
      and provider_payment_id = p_provider_payment_id
      and id <> v_order.id
  ) then
    raise exception 'PROVIDER_PAYMENT_ALREADY_USED' using errcode = '23505';
  end if;

  select * into v_existing
  from public.prime_subscriptions
  where user_id = v_order.user_id
    and status = 'active'
    and current_period_end > v_now
  order by current_period_end desc
  limit 1
  for update;

  v_period_start := greatest(
    v_now,
    coalesce(v_existing.current_period_end, v_now)
  );
  v_period_end := v_period_start + make_interval(months => v_plan.duration_months);

  update public.payment_orders
  set status = 'paid',
      provider_payment_id = p_provider_payment_id,
      paid_at = v_now,
      verified_at = v_now,
      updated_at = v_now
  where id = v_order.id;

  if v_existing.id is not null then
    update public.prime_subscriptions
    set plan_id = v_order.plan_id,
        provider = v_order.provider,
        status = 'active',
        current_period_start = coalesce(v_existing.current_period_start, v_period_start),
        current_period_end = v_period_end,
        last_payment_order_id = v_order.id,
        updated_at = v_now
    where id = v_existing.id;
  else
    insert into public.prime_subscriptions (
      user_id, plan_id, provider, status,
      current_period_start, current_period_end, last_payment_order_id
    ) values (
      v_order.user_id, v_order.plan_id, v_order.provider, 'active',
      v_period_start, v_period_end, v_order.id
    );
  end if;

  update auth.users
  set raw_app_meta_data =
        coalesce(raw_app_meta_data, '{}'::jsonb)
        || jsonb_build_object(
          'plan', 'prime',
          'subscription_status', 'active',
          'current_period_end', v_period_end,
          'prime_expires_at', v_period_end
        ),
      updated_at = v_now
  where id = v_order.user_id;

  if not found then
    raise exception 'PAYMENT_USER_NOT_FOUND' using errcode = 'P0002';
  end if;

  return jsonb_build_object(
    'applied', true,
    'order_id', v_order.id,
    'user_id', v_order.user_id,
    'current_period_start', v_period_start,
    'current_period_end', v_period_end
  );
end;
$$;

revoke all on function public.albidu_apply_verified_prime_payment(uuid,text,bigint,text,text,integer)
  from public, anon, authenticated;
grant execute on function public.albidu_apply_verified_prime_payment(uuid,text,bigint,text,text,integer)
  to service_role;
