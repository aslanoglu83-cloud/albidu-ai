-- MCP governance records and per-user tool grants.
-- This migration is additive and must be applied to a dedicated staging project first.
-- Manifests are administrator-managed; end users can only read approved manifests.
-- User grants are read-only to clients and are written only by the authenticated Worker
-- after explicit user consent. No MCP endpoint is invoked by this migration.

create unique index if not exists integration_connections_id_user_provider_uidx
  on public.integration_connections(id,user_id,provider_id);

create table if not exists public.integration_mcp_manifests (
  manifest_id text primary key check (manifest_id ~ '^[a-z][a-z0-9-]{1,48}$'),
  display_name text not null check (length(display_name) between 1 and 120),
  endpoint text not null check (endpoint ~ '^https://'),
  status text not null default 'pending'
    check (status in ('pending','approved','rejected','disabled')),
  manifest jsonb not null check (jsonb_typeof(manifest) = 'object'),
  approved_tools jsonb not null default '[]'::jsonb
    check (jsonb_typeof(approved_tools) = 'array'
      and jsonb_array_length(approved_tools) between 0 and 40),
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    status <> 'approved'
    or (reviewed_by is not null and length(reviewed_by) between 1 and 256
        and reviewed_at is not null and jsonb_array_length(approved_tools) > 0)
  )
);
alter table public.integration_mcp_manifests enable row level security;
drop policy if exists integration_mcp_manifests_read_approved
  on public.integration_mcp_manifests;
create policy integration_mcp_manifests_read_approved
  on public.integration_mcp_manifests
  for select to authenticated
  using (status = 'approved');
revoke all on public.integration_mcp_manifests from public,anon,authenticated;
grant select on public.integration_mcp_manifests to authenticated;
grant all on public.integration_mcp_manifests to service_role;

create table if not exists public.integration_mcp_user_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid not null,
  provider_id text not null default 'custom-mcp'
    check (provider_id = 'custom-mcp'),
  manifest_id text not null
    references public.integration_mcp_manifests(manifest_id) on delete restrict,
  tool_name text not null check (tool_name ~ '^[a-z][a-z0-9_-]{1,63}$'),
  permission_id text not null,
  status text not null default 'granted' check (status in ('granted','revoked')),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint integration_mcp_grant_permission_id_check
    check (permission_id = 'mcp:' || manifest_id || ':' || tool_name),
  constraint integration_mcp_grant_revocation_check
    check ((status = 'granted' and revoked_at is null)
        or (status = 'revoked' and revoked_at is not null)),
  constraint integration_mcp_grant_connection_owner_fk
    foreign key (connection_id,user_id,provider_id)
    references public.integration_connections(id,user_id,provider_id)
    on delete cascade,
  constraint integration_mcp_user_tool_unique
    unique (user_id,connection_id,manifest_id,tool_name)
);
create index if not exists integration_mcp_user_grants_lookup_idx
  on public.integration_mcp_user_grants(user_id,connection_id,status);
alter table public.integration_mcp_user_grants enable row level security;
drop policy if exists integration_mcp_user_grants_read_own
  on public.integration_mcp_user_grants;
create policy integration_mcp_user_grants_read_own
  on public.integration_mcp_user_grants
  for select to authenticated
  using (user_id = auth.uid());
revoke all on public.integration_mcp_user_grants from public,anon,authenticated;
grant select on public.integration_mcp_user_grants to authenticated;
grant all on public.integration_mcp_user_grants to service_role;

-- No client INSERT/UPDATE/DELETE policy exists for either table.
-- The Worker must verify the authenticated user, active connection ownership,
-- approved manifest status and exact per-tool consent before every MCP call.
