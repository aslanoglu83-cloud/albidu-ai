-- Safe registration of administrator-approved MCP servers.
-- Registration creates metadata only. It does not probe or contact the remote endpoint.
-- Keep every new MCP connection pending until a separately verified egress guard exists.

alter table public.integration_connections
  add column if not exists manifest_id text
  references public.integration_mcp_manifests(manifest_id) on delete restrict;

create unique index if not exists integration_connections_user_manifest_uidx
  on public.integration_connections(user_id,manifest_id)
  where manifest_id is not null;

create or replace function public.create_integration_mcp_connection(
  p_user_id uuid,
  p_manifest_id text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_manifest public.integration_mcp_manifests%rowtype;
  v_connection public.integration_connections%rowtype;
begin
  if p_user_id is null or p_manifest_id !~ '^[a-z][a-z0-9-]{1,48}$' then
    raise exception 'Invalid MCP connection request';
  end if;

  select * into v_manifest
    from public.integration_mcp_manifests
   where manifest_id = p_manifest_id and status = 'approved'
   for share;
  if not found then
    raise exception 'MCP manifest is not approved';
  end if;

  select * into v_connection
    from public.integration_connections
   where user_id = p_user_id and manifest_id = p_manifest_id
   for update;

  if found and v_connection.status = 'connected' then
    return to_jsonb(v_connection);
  end if;

  insert into public.integration_connections(
    user_id,provider_id,display_name,status,granted_permissions,
    provider_scopes,provider_account_ref,manifest_id,updated_at
  ) values (
    p_user_id,'custom-mcp',v_manifest.display_name,'pending',
    '{}'::text[],'{}'::text[],'mcp:' || p_manifest_id,p_manifest_id,now()
  )
  on conflict (user_id,manifest_id) where manifest_id is not null
  do update set
    display_name = excluded.display_name,
    status = 'pending',
    granted_permissions = '{}'::text[],
    provider_scopes = '{}'::text[],
    provider_account_ref = excluded.provider_account_ref,
    updated_at = now()
  returning * into v_connection;

  insert into public.integration_audit_log(
    user_id,connection_id,provider_id,action,outcome,safe_metadata
  ) values (
    p_user_id,v_connection.id,'custom-mcp','mcp.connection.register','success',
    jsonb_build_object('manifest_id',p_manifest_id,'status','pending','network_contacted',false)
  );

  return to_jsonb(v_connection);
end;
$$;

revoke all on function public.create_integration_mcp_connection(uuid,text)
  from public,anon,authenticated;
grant execute on function public.create_integration_mcp_connection(uuid,text)
  to service_role;
