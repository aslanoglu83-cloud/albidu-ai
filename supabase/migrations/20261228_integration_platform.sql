-- Additive integration metadata and credential isolation. Do not apply before staging approval.
create table if not exists public.integration_connections (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 provider_id text not null check (provider_id ~ '^[a-z][a-z0-9-]{1,60}$'),
 display_name text not null,
 status text not null default 'pending' check (status in ('pending','connected','expired','revoked','error')),
 granted_permissions text[] not null default '{}',
 provider_scopes text[] not null default '{}',
 provider_account_ref text,
 connected_at timestamptz,
 last_used_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (user_id,provider_id,provider_account_ref)
);
create index if not exists integration_connections_user_idx on public.integration_connections(user_id,created_at desc);
alter table public.integration_connections enable row level security;
drop policy if exists integration_connections_select_own on public.integration_connections;
create policy integration_connections_select_own on public.integration_connections for select to authenticated using(user_id=auth.uid());
-- Clients may inspect and remove their own connection metadata, but cannot forge a
-- connected status, provider scopes, or credential ownership. Only service_role writes.
drop policy if exists integration_connections_insert_own on public.integration_connections;
drop policy if exists integration_connections_update_own on public.integration_connections;
drop policy if exists integration_connections_delete_own on public.integration_connections;
create policy integration_connections_delete_own on public.integration_connections for delete to authenticated using(user_id=auth.uid());
grant select,delete on public.integration_connections to authenticated;
grant all on public.integration_connections to service_role;

-- Credentials are never exposed to authenticated clients. Encrypt before insert using a managed key.
create table if not exists public.integration_credentials (
 connection_id uuid primary key references public.integration_connections(id) on delete cascade,
 access_token_ciphertext bytea,
 access_token_iv bytea,
 refresh_token_ciphertext bytea,
 refresh_token_iv bytea,
 token_expires_at timestamptz,
 encryption_key_version text not null,
 updated_at timestamptz not null default now()
);
alter table public.integration_credentials enable row level security;
revoke all on public.integration_credentials from public,anon,authenticated;
grant all on public.integration_credentials to service_role;

create table if not exists public.integration_oauth_transactions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 provider_id text not null,
 state_hash text not null unique,
 code_verifier_ciphertext bytea not null,
 code_verifier_iv bytea not null,
 encryption_key_version text not null,
 redirect_uri text not null,
 expires_at timestamptz not null,
 consumed_at timestamptz,
 created_at timestamptz not null default now()
);
alter table public.integration_oauth_transactions enable row level security;
revoke all on public.integration_oauth_transactions from public,anon,authenticated;
grant all on public.integration_oauth_transactions to service_role;

create table if not exists public.integration_audit_log (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 connection_id uuid references public.integration_connections(id) on delete set null,
 provider_id text not null,
 action text not null,
 permission text,
 outcome text not null check(outcome in ('allowed','denied','success','failure')),
 request_id text,
 safe_metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create index if not exists integration_audit_user_time_idx on public.integration_audit_log(user_id,created_at desc);
alter table public.integration_audit_log enable row level security;
drop policy if exists integration_audit_select_own on public.integration_audit_log;
create policy integration_audit_select_own on public.integration_audit_log for select to authenticated using(user_id=auth.uid());
revoke insert,update,delete on public.integration_audit_log from anon,authenticated;
grant select on public.integration_audit_log to authenticated;
grant all on public.integration_audit_log to service_role;

-- Consume OAuth state exactly once, only while unexpired. The RPC is service-role-only.
create or replace function public.consume_integration_oauth_transaction(p_state_hash text)
returns setof public.integration_oauth_transactions
language sql
security definer
set search_path = public
as $$
  update public.integration_oauth_transactions
     set consumed_at = now()
   where state_hash = p_state_hash
     and consumed_at is null
     and expires_at > now()
  returning *;
$$;
revoke all on function public.consume_integration_oauth_transaction(text) from public, anon, authenticated;
grant execute on function public.consume_integration_oauth_transaction(text) to service_role;
