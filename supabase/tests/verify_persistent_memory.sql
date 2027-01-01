-- Run after 20270101_user_memories.sql in Supabase SQL Editor.
do $albidu$
begin
  if to_regclass('public.user_memories') is null then
    raise exception 'user_memories table is missing';
  end if;
  if not exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'user_memories' and c.relrowsecurity
  ) then
    raise exception 'user_memories RLS is not enabled';
  end if;
  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and tablename = 'user_memories'
      and indexname = 'user_memories_user_key_uidx'
  ) then
    raise exception 'user_memories unique upsert index is missing';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'user_memories'
      and policyname = 'user_memories_manage_own'
      and cmd = 'ALL'
  ) then
    raise exception 'user_memories owner-only RLS policy is missing';
  end if;
end;
$albidu$;
