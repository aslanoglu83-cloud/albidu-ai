-- AlBiDu AI: kalici sohbet, kullanici profilleri ve guvenli yonetici RPC'leri
-- Bu migration mevcut verileri silmez. Supabase SQL Editor'de bir kez calistirilmalidir.
-- Yonetici yetkisi: yalnizca auth.users.raw_app_meta_data.role = 'admin' olan hesaplar.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now(),
  last_sign_in_at timestamptz,
  updated_at timestamptz not null default now()
);

-- Tablo daha once farkli bir surumde olusturulmussa eksik sutunlari tamamla.
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists last_sign_in_at timestamptz;
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

create or replace function public.albidu_sync_profile()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  insert into public.profiles (id, email, created_at, last_sign_in_at, updated_at)
  values (new.id, new.email, coalesce(new.created_at, now()), new.last_sign_in_at, now())
  on conflict (id) do update
    set email = excluded.email,
        last_sign_in_at = excluded.last_sign_in_at,
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists albidu_sync_profile_trigger on auth.users;
create trigger albidu_sync_profile_trigger
after insert or update of email, last_sign_in_at on auth.users
for each row execute function public.albidu_sync_profile();

insert into public.profiles (id, email, created_at, last_sign_in_at)
select id, email, coalesce(created_at, now()), last_sign_in_at
from auth.users
on conflict (id) do update
set email = excluded.email,
    last_sign_in_at = excluded.last_sign_in_at;

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Yeni sohbet',
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.conversations add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.conversations add column if not exists title text not null default 'Yeni sohbet';
alter table public.conversations add column if not exists messages jsonb not null default '[]'::jsonb;
alter table public.conversations add column if not exists created_at timestamptz not null default now();
alter table public.conversations add column if not exists updated_at timestamptz not null default now();

create index if not exists conversations_user_updated_idx
on public.conversations (user_id, updated_at desc);

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_settings add column if not exists settings jsonb not null default '{}'::jsonb;
alter table public.user_settings add column if not exists updated_at timestamptz not null default now();
create unique index if not exists user_settings_user_id_uidx on public.user_settings (user_id);

create table if not exists public.admin_audit_logs (
  id bigint generated always as identity primary key,
  admin_user_id uuid not null references auth.users(id),
  action text not null,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_logs_created_idx
on public.admin_audit_logs (created_at desc);

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.user_settings enable row level security;
alter table public.admin_audit_logs enable row level security;

-- Eski ve daha genis izinlerin yeni guvenli politikalarla cakismamasi icin
-- bu dort tabloda onceki tum RLS politikalarini kaldirip asagida yeniden kur.
DO $albidu$
DECLARE pol record;
begin
  for pol in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('profiles','conversations','user_settings','admin_audit_logs')
  loop
    execute format('drop policy if exists %I on %I.%I',
      pol.policyname, pol.schemaname, pol.tablename);
  end loop;
end;
$albidu$;
drop policy if exists "profile_read_own" on public.profiles;
create policy "profile_read_own" on public.profiles
for select to authenticated using (id = auth.uid());

drop policy if exists "conversation_read_own" on public.conversations;
create policy "conversation_read_own" on public.conversations
for select to authenticated using (user_id = auth.uid());

drop policy if exists "conversation_insert_own" on public.conversations;
create policy "conversation_insert_own" on public.conversations
for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "conversation_update_own" on public.conversations;
create policy "conversation_update_own" on public.conversations
for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "conversation_delete_own" on public.conversations;
create policy "conversation_delete_own" on public.conversations
for delete to authenticated using (user_id = auth.uid());

drop policy if exists "settings_read_own" on public.user_settings;
create policy "settings_read_own" on public.user_settings
for select to authenticated using (user_id = auth.uid());

drop policy if exists "settings_insert_own" on public.user_settings;
create policy "settings_insert_own" on public.user_settings
for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "settings_update_own" on public.user_settings;
create policy "settings_update_own" on public.user_settings
for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "audit_no_direct_access" on public.admin_audit_logs;
create policy "audit_no_direct_access" on public.admin_audit_logs
for all to authenticated using (false) with check (false);

create or replace function public.albidu_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
set row_security = off
as $$
declare result jsonb;
begin
  if not public.albidu_is_admin() then
    raise exception 'ADMIN_ACCESS_DENIED' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'total_users', (select count(*) from public.profiles),
    'active_users_24h', (select count(*) from public.profiles where last_sign_in_at >= now() - interval '24 hours'),
    'total_conversations', (select count(*) from public.conversations),
    'total_messages', (select coalesce(sum(jsonb_array_length(messages)), 0) from public.conversations),
    'updated_at', now()
  ) into result;

  return result;
end;
$$;

create or replace function public.admin_list_users(p_limit integer default 50, p_offset integer default 0)
returns table (
  user_id uuid,
  email text,
  registered_at timestamptz,
  last_sign_in_at timestamptz,
  conversation_count bigint,
  message_count bigint
)
language plpgsql
stable
security definer
set search_path = public, auth
set row_security = off
as $$
begin
  if not public.albidu_is_admin() then
    raise exception 'ADMIN_ACCESS_DENIED' using errcode = '42501';
  end if;

  return query
  select p.id, p.email, p.created_at, p.last_sign_in_at,
    count(c.id)::bigint,
    coalesce(sum(jsonb_array_length(c.messages)), 0)::bigint
  from public.profiles p
  left join public.conversations c on c.user_id = p.id
  group by p.id, p.email, p.created_at, p.last_sign_in_at
  order by p.created_at desc
  limit greatest(1, least(coalesce(p_limit, 50), 100))
  offset greatest(0, coalesce(p_offset, 0));
end;
$$;

create or replace function public.admin_list_conversations(p_limit integer default 50, p_offset integer default 0)
returns table (
  conversation_id uuid,
  user_id uuid,
  user_email text,
  title text,
  message_count integer,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public, auth
set row_security = off
as $$
begin
  if not public.albidu_is_admin() then
    raise exception 'ADMIN_ACCESS_DENIED' using errcode = '42501';
  end if;

  insert into public.admin_audit_logs (admin_user_id, action, metadata)
  values (auth.uid(), 'list_conversations', jsonb_build_object('limit', p_limit, 'offset', p_offset));

  return query
  select c.id, c.user_id, p.email, c.title,
    jsonb_array_length(c.messages), c.created_at, c.updated_at
  from public.conversations c
  left join public.profiles p on p.id = c.user_id
  order by c.updated_at desc
  limit greatest(1, least(coalesce(p_limit, 50), 100))
  offset greatest(0, coalesce(p_offset, 0));
end;
$$;

create or replace function public.admin_get_conversation(p_conversation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
set row_security = off
as $$
declare result jsonb;
begin
  if not public.albidu_is_admin() then
    raise exception 'ADMIN_ACCESS_DENIED' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'id', c.id,
    'user_id', c.user_id,
    'user_email', p.email,
    'title', c.title,
    'messages', c.messages,
    'created_at', c.created_at,
    'updated_at', c.updated_at
  ) into result
  from public.conversations c
  left join public.profiles p on p.id = c.user_id
  where c.id = p_conversation_id;

  if result is null then
    raise exception 'CONVERSATION_NOT_FOUND' using errcode = 'P0002';
  end if;

  insert into public.admin_audit_logs (admin_user_id, action, target_id)
  values (auth.uid(), 'view_conversation', p_conversation_id::text);

  return result;
end;
$$;

revoke all on function public.admin_dashboard_stats() from public;
revoke all on function public.admin_list_users(integer, integer) from public;
revoke all on function public.admin_list_conversations(integer, integer) from public;
revoke all on function public.admin_get_conversation(uuid) from public;
grant execute on function public.admin_dashboard_stats() to authenticated;
grant execute on function public.admin_list_users(integer, integer) to authenticated;
grant execute on function public.admin_list_conversations(integer, integer) to authenticated;
grant execute on function public.admin_get_conversation(uuid) to authenticated;

-- Yonetici hesabini yetkilendirmek icin Supabase SQL Editor'de su satiri
-- kendi giris e-posta adresinizle duzenleyip bir kez calistirin:
-- update auth.users
-- set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
-- where lower(email) = lower('YOUR_LOGIN_EMAIL');
