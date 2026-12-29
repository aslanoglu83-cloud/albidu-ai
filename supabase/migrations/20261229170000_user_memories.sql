-- AlBiDu AI: account-scoped persistent memories
-- Additive migration. Apply to isolated staging first; do not assume production state.
-- The Worker accesses this table with the service role after validating the user's Bearer token.

create table if not exists public.user_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  memory_key varchar(100) not null
    check (memory_key ~ '^[a-zA-Z0-9_-]{2,100}$'),
  memory_value varchar(500) not null
    check (char_length(trim(memory_value)) between 1 and 500),
  category varchar(50) not null default 'general'
    check (category ~ '^[a-zA-Z0-9_-]{1,50}$'),
  source varchar(50) not null default 'conversation'
    check (source ~ '^[a-zA-Z0-9_-]{1,50}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_memories_user_key_unique unique (user_id, memory_key)
);

create index if not exists user_memories_user_updated_idx
  on public.user_memories (user_id, updated_at desc);

alter table public.user_memories enable row level security;

-- No browser role can read or mutate memory rows directly.
-- All access is mediated by the authenticated Worker API.
drop policy if exists user_memories_no_client_access on public.user_memories;
create policy user_memories_no_client_access
  on public.user_memories
  for all
  to anon, authenticated
  using (false)
  with check (false);

revoke all on public.user_memories from public, anon, authenticated;
grant all on public.user_memories to service_role;
