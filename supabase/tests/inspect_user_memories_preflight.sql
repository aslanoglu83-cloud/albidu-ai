-- READ-ONLY PREFLIGHT for public.user_memories.
-- Run this in the intended STAGING Supabase SQL Editor BEFORE applying the migration.
-- It does not create, alter, delete, or expose memory row contents.

-- 1) Does the table already exist, and is RLS enabled?
select
  n.nspname as schema_name,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as force_rls
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'user_memories';

-- 2) Existing columns and data types.
select
  column_name,
  data_type,
  character_maximum_length,
  is_nullable,
  column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'user_memories'
order by ordinal_position;

-- 3) Existing constraints and FK delete behavior.
select
  con.conname,
  con.contype,
  pg_get_constraintdef(con.oid) as definition
from pg_constraint con
join pg_class rel on rel.oid = con.conrelid
join pg_namespace n on n.oid = rel.relnamespace
where n.nspname = 'public'
  and rel.relname = 'user_memories'
order by con.contype, con.conname;

-- 4) Existing RLS policies.
select
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
from pg_policies
where schemaname = 'public'
  and tablename = 'user_memories'
order by policyname;

-- 5) Effective table privileges for relevant Supabase roles.
select
  role_name,
  has_table_privilege(role_name, 'public.user_memories', 'SELECT') as can_select,
  has_table_privilege(role_name, 'public.user_memories', 'INSERT') as can_insert,
  has_table_privilege(role_name, 'public.user_memories', 'UPDATE') as can_update,
  has_table_privilege(role_name, 'public.user_memories', 'DELETE') as can_delete
from (values ('anon'), ('authenticated'), ('service_role')) as roles(role_name);

-- 6) Migration history, if Supabase migration tracking is accessible.
select version
from supabase_migrations.schema_migrations
where version = '20261229170000'
order by version;
