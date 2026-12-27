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
-- Authenticated clients may inspect only their own metadata. Only service_role may
-- create, update or remove connections, scopes and credential ownership.
drop policy if exists integration_connections_insert_own on public.integration_connections;
drop policy if exists integration_connections_update_own on public.integration_connections;
drop policy if exists integration_connections_delete_own on public.integration_connections;
revoke all on public.integration_connections from public,anon,authenticated;
grant select on public.integration_connections to authenticated;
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
create index if not exists integration_oauth_user_time_idx on public.integration_oauth_transactions(user_id,created_at desc);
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
revoke all on public.integration_audit_log from public,anon,authenticated;
grant select on public.integration_audit_log to authenticated;
grant all on public.integration_audit_log to service_role;


-- Atomically enforce the per-user OAuth-start quota and persist the encrypted
-- one-time transaction in the same database transaction. Concurrent requests
-- for one user serialize on a transaction-scoped advisory lock.
create or replace function public.create_integration_oauth_transaction(
 p_id uuid,
 p_user_id uuid,
 p_provider_id text,
 p_state_hash text,
 p_code_verifier_ciphertext bytea,
 p_code_verifier_iv bytea,
 p_encryption_key_version text,
 p_redirect_uri text,
 p_expires_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare recent_count integer;
begin
 if p_expires_at <= now() or p_expires_at > now() + interval '15 minutes' then
   raise exception 'Invalid OAuth transaction expiry';
 end if;
 if p_provider_id not in ('google-workspace','github','slack') then
   raise exception 'Unsupported OAuth provider';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,0));
 select count(*) into recent_count
   from public.integration_oauth_transactions
  where user_id = p_user_id
    and created_at >= now() - interval '10 minutes';
 if recent_count >= 10 then
   return false;
 end if;
 insert into public.integration_oauth_transactions(
   id,user_id,provider_id,state_hash,code_verifier_ciphertext,
   code_verifier_iv,encryption_key_version,redirect_uri,expires_at
 ) values (
   p_id,p_user_id,p_provider_id,p_state_hash,p_code_verifier_ciphertext,
   p_code_verifier_iv,p_encryption_key_version,p_redirect_uri,p_expires_at
 );
 return true;
end;
$$;
revoke all on function public.create_integration_oauth_transaction(uuid,uuid,text,text,bytea,bytea,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.create_integration_oauth_transaction(uuid,uuid,text,text,bytea,bytea,text,text,timestamptz) to service_role;

-- Consume OAuth state exactly once, only while unexpired. The RPC is service-role-only.
create or replace function public.consume_integration_oauth_transaction(p_state_hash text)
returns setof public.integration_oauth_transactions
language sql
security definer
set search_path = pg_catalog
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

-- Serialize OAuth refreshes per connection to prevent rotating refresh-token races.
create table if not exists public.integration_refresh_locks (
 connection_id uuid primary key references public.integration_connections(id) on delete cascade,
 lock_token uuid not null,
 locked_until timestamptz not null
);
alter table public.integration_refresh_locks enable row level security;
revoke all on public.integration_refresh_locks from public,anon,authenticated;
grant all on public.integration_refresh_locks to service_role;

create or replace function public.acquire_integration_refresh_lock(
 p_connection_id uuid,
 p_lock_token uuid,
 p_ttl_seconds integer default 30
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare acquired boolean := false;
begin
 insert into public.integration_refresh_locks(connection_id,lock_token,locked_until)
 values (
   p_connection_id,
   p_lock_token,
   now() + make_interval(secs => greatest(10,least(coalesce(p_ttl_seconds,30),120)))
 )
 on conflict(connection_id) do update
   set lock_token = excluded.lock_token,
       locked_until = excluded.locked_until
   where public.integration_refresh_locks.locked_until < now()
 returning true into acquired;
 return coalesce(acquired,false);
end;
$$;
revoke all on function public.acquire_integration_refresh_lock(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.acquire_integration_refresh_lock(uuid,uuid,integer) to service_role;

create or replace function public.release_integration_refresh_lock(
 p_connection_id uuid,
 p_lock_token uuid
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare released boolean := false;
begin
 delete from public.integration_refresh_locks
  where connection_id = p_connection_id and lock_token = p_lock_token
 returning true into released;
 return coalesce(released,false);
end;
$$;
revoke all on function public.release_integration_refresh_lock(uuid,uuid) from public,anon,authenticated;
grant execute on function public.release_integration_refresh_lock(uuid,uuid) to service_role;
