-- Run after 20261229170000_user_memories.sql in the isolated staging project.
-- Read-only verification; raises an exception if the expected security contract is absent.

do $verify$
declare
  v_rls boolean;
  v_service_select boolean;
  v_auth_select boolean;
  v_anon_select boolean;
  v_user_fk_cascade boolean;
  v_unique_key boolean;
  v_required_columns integer;
  v_deny_policy boolean;
begin
  select c.relrowsecurity
    into v_rls
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'user_memories';

  if v_rls is distinct from true then
    raise exception 'user_memories RLS is not enabled';
  end if;

  select has_table_privilege('service_role', 'public.user_memories', 'SELECT')
    into v_service_select;
  select has_table_privilege('authenticated', 'public.user_memories', 'SELECT')
    into v_auth_select;
  select has_table_privilege('anon', 'public.user_memories', 'SELECT')
    into v_anon_select;

  if v_service_select is distinct from true then
    raise exception 'service_role lacks SELECT on user_memories';
  end if;
  if v_auth_select is distinct from false or v_anon_select is distinct from false then
    raise exception 'anon/authenticated unexpectedly have direct SELECT privilege';
  end if;

  select exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'user_memories'
      and c.contype = 'f'
      and pg_get_constraintdef(c.oid) ilike '%FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE%'
  ) into v_user_fk_cascade;

  if v_user_fk_cascade is distinct from true then
    raise exception 'user_memories user_id FK cascade is missing';
  end if;

  select exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'user_memories'
      and c.contype = 'u'
      and pg_get_constraintdef(c.oid) ilike '%(user_id, memory_key)%'
  ) into v_unique_key;

  if v_unique_key is distinct from true then
    raise exception 'user_memories unique(user_id,memory_key) constraint is missing';
  end if;

  select count(*) into v_required_columns
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'user_memories'
    and column_name in ('id','user_id','memory_key','memory_value','category','source','created_at','updated_at');

  if v_required_columns <> 8 then
    raise exception 'user_memories expected columns missing; found % of 8', v_required_columns;
  end if;

  select exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'user_memories'
      and policyname = 'user_memories_no_client_access'
      and roles @> array['anon','authenticated']::name[]
      and cmd = 'ALL'
  ) into v_deny_policy;

  if v_deny_policy is distinct from true then
    raise exception 'user_memories explicit client-deny policy is missing';
  end if;

  raise notice 'PASS: user_memories columns, owner cascade, unique key, RLS and grants verified';
end;
$verify$;
