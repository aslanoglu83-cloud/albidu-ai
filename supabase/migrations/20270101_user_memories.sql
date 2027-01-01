-- AlBiDu AI: account-scoped persistent memory storage.
-- Safe to apply repeatedly. User data is isolated by RLS; Worker requests use
-- the authenticated user's Supabase JWT, not a service-role credential.

create table if not exists public.user_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  memory_key text not null
    check (memory_key ~ '^[A-Za-z0-9_-]{2,100}$'),
  memory_value text not null
    check (char_length(btrim(memory_value)) between 1 and 500),
  category text not null default 'general'
    check (category ~ '^[A-Za-z0-9_-]{1,50}$'),
  source text not null default 'conversation'
    check (source in ('conversation', 'user')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The Worker upserts by (user_id, memory_key); this unique index is required
-- for PostgREST's on_conflict=user_id,memory_key resolution.
create unique index if not exists user_memories_user_key_uidx
  on public.user_memories (user_id, memory_key);

create index if not exists user_memories_user_updated_idx
  on public.user_memories (user_id, updated_at desc);

alter table public.user_memories enable row level security;

drop policy if exists user_memories_manage_own on public.user_memories;
create policy user_memories_manage_own
  on public.user_memories
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

revoke all on public.user_memories from public, anon;
grant select, insert, update, delete on public.user_memories to authenticated;
