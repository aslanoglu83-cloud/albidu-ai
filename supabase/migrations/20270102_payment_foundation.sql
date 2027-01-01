-- Provider-neutral payment foundation for AlBiDu Prime.
-- Schema only: do not enable checkout until a provider adapter verifies signatures,
-- idempotency, amount/currency/plan and the provider's authoritative payment state.
-- Apply to staging first; this migration is not auto-applied by GitHub Actions.

create table if not exists public.payment_plan_catalog (
  plan_id text primary key check (plan_id ~ '^[a-z][a-z0-9_-]{1,40}$'),
  display_name text not null check (length(display_name) between 1 and 80),
  duration_months integer not null check (duration_months in (1,3,6,12)),
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null check (currency = 'TRY'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.payment_plan_catalog
  (plan_id,display_name,duration_months,amount_minor,currency,active)
values
  ('prime-monthly','AlBiDu Prime Aylık',1,29900,'TRY',true),
  ('prime-quarterly','AlBiDu Prime 3 Aylık',3,79900,'TRY',true),
  ('prime-semiannual','AlBiDu Prime 6 Aylık',6,149900,'TRY',true),
  ('prime-annual','AlBiDu Prime Yıllık',12,279900,'TRY',true)
on conflict (plan_id) do nothing;

create table if not exists public.payment_customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('iyzico','paytr')),
  provider_customer_id text not null check (length(provider_customer_id) between 1 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider,user_id),
  unique (provider,provider_customer_id)
);

create table if not exists public.payment_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references public.payment_plan_catalog(plan_id),
  provider text not null check (provider in ('iyzico','paytr')),
  provider_order_id text,
  idempotency_key text not null check (length(idempotency_key) between 16 and 160),
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null check (currency = 'TRY'),
  status text not null default 'created'
    check (status in ('created','pending','paid','failed','cancelled','refunded','expired')),
  checkout_url text,
  expires_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id,idempotency_key),
  unique (provider,provider_order_id)
);
create index if not exists payment_orders_user_created_idx
  on public.payment_orders(user_id,created_at desc);

create table if not exists public.prime_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references public.payment_plan_catalog(plan_id),
  provider text not null check (provider in ('iyzico','paytr')),
  provider_customer_id text,
  provider_subscription_id text,
  status text not null
    check (status in ('pending','active','past_due','cancelled','expired','refunded')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  cancelled_at timestamptz,
  last_payment_order_id uuid references public.payment_orders(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (current_period_end is null or current_period_start is null
    or current_period_end > current_period_start)
);
create unique index if not exists prime_subscriptions_provider_uidx
  on public.prime_subscriptions(provider,provider_subscription_id)
  where provider_subscription_id is not null;
create index if not exists prime_subscriptions_user_status_idx
  on public.prime_subscriptions(user_id,status,current_period_end desc);

create table if not exists public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('iyzico','paytr')),
  provider_event_id text not null check (length(provider_event_id) between 1 and 200),
  event_type text not null check (length(event_type) between 1 and 120),
  payload_sha256 text not null check (payload_sha256 ~ '^[a-f0-9]{64}$'),
  status text not null default 'received'
    check (status in ('received','processing','applied','ignored','failed')),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  failure_code text,
  unique(provider,provider_event_id)
);
create index if not exists payment_webhook_events_status_idx
  on public.payment_webhook_events(status,received_at);

alter table public.payment_plan_catalog enable row level security;
alter table public.payment_customers enable row level security;
alter table public.payment_orders enable row level security;
alter table public.prime_subscriptions enable row level security;
alter table public.payment_webhook_events enable row level security;

drop policy if exists payment_plan_catalog_read_active on public.payment_plan_catalog;
create policy payment_plan_catalog_read_active on public.payment_plan_catalog
  for select to anon,authenticated using (active = true);

drop policy if exists payment_customers_read_own on public.payment_customers;
create policy payment_customers_read_own on public.payment_customers
  for select to authenticated using (user_id = auth.uid());

drop policy if exists payment_orders_read_own on public.payment_orders;
create policy payment_orders_read_own on public.payment_orders
  for select to authenticated using (user_id = auth.uid());

drop policy if exists prime_subscriptions_read_own on public.prime_subscriptions;
create policy prime_subscriptions_read_own on public.prime_subscriptions
  for select to authenticated using (user_id = auth.uid());

-- Clients may read only their own payment metadata. All writes and all webhook
-- records are service-role-only. Never store card numbers, CVV or raw webhook bodies.
revoke all on public.payment_plan_catalog from public,anon,authenticated;
grant select on public.payment_plan_catalog to anon,authenticated;
grant all on public.payment_plan_catalog to service_role;

revoke all on public.payment_customers from public,anon,authenticated;
grant select on public.payment_customers to authenticated;
grant all on public.payment_customers to service_role;

revoke all on public.payment_orders from public,anon,authenticated;
grant select on public.payment_orders to authenticated;
grant all on public.payment_orders to service_role;

revoke all on public.prime_subscriptions from public,anon,authenticated;
grant select on public.prime_subscriptions to authenticated;
grant all on public.prime_subscriptions to service_role;

revoke all on public.payment_webhook_events from public,anon,authenticated;
grant all on public.payment_webhook_events to service_role;
