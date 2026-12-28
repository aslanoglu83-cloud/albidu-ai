-- Atomic MCP governance mutations: state changes and audit records commit together.
-- Execute only from the authenticated Worker through service_role RPC calls.
create or replace function public.review_integration_mcp_manifest(
 p_actor_user_id uuid,p_actor_email text,p_manifest jsonb,p_status text,p_approved_tools jsonb
) returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare v_manifest_id text; v_result jsonb; v_reviewed_at timestamptz; v_reviewed_by text;
begin
 if p_actor_user_id is null or p_actor_email is null or length(p_actor_email) not between 1 and 256 then raise exception 'invalid administrator identity'; end if;
 if p_status not in ('pending','approved','rejected','disabled') then raise exception 'invalid MCP manifest status'; end if;
 if jsonb_typeof(p_manifest)<>'object' or jsonb_typeof(p_approved_tools)<>'array' or jsonb_array_length(p_approved_tools)>40 then raise exception 'invalid MCP manifest payload'; end if;
 v_manifest_id:=p_manifest->>'id';
 if v_manifest_id is null or v_manifest_id !~ '^[a-z][a-z0-9-]{1,48}$' then raise exception 'invalid MCP manifest identifier'; end if;
 if p_status='approved' and jsonb_array_length(p_approved_tools)=0 then raise exception 'approved manifest requires at least one tool'; end if;
 if exists(select 1 from jsonb_array_elements(p_approved_tools) as approved(value)
  where not exists(select 1 from jsonb_array_elements(coalesce(p_manifest->'tools','[]'::jsonb)) as declared(value)
   where declared.value->>'name'=coalesce(approved.value->>'name',approved.value #>> '{}'))) then
  raise exception 'approved tool is not declared in manifest';
 end if;
 v_reviewed_at:=case when p_status='pending' then null else pg_catalog.now() end;
 v_reviewed_by:=case when p_status='pending' then null else p_actor_email end;
 insert into public.integration_mcp_manifests as saved_manifest(
  manifest_id,display_name,endpoint,status,manifest,approved_tools,reviewed_by,reviewed_at,updated_at
 ) values(v_manifest_id,p_manifest->>'name',p_manifest->>'endpoint',p_status,p_manifest,p_approved_tools,v_reviewed_by,v_reviewed_at,pg_catalog.now())
 on conflict(manifest_id) do update set display_name=excluded.display_name,endpoint=excluded.endpoint,status=excluded.status,
  manifest=excluded.manifest,approved_tools=excluded.approved_tools,reviewed_by=excluded.reviewed_by,
  reviewed_at=excluded.reviewed_at,updated_at=pg_catalog.now()
 returning pg_catalog.to_jsonb(saved_manifest) into v_result;
 insert into public.integration_audit_log(user_id,provider_id,action,outcome,safe_metadata)
 values(p_actor_user_id,'custom-mcp','mcp.manifest.review','success',
  pg_catalog.jsonb_build_object('manifest_id',v_manifest_id,'status',p_status,
   'approved_tool_count',pg_catalog.jsonb_array_length(p_approved_tools),'administrator',true));
 return v_result;
end; $$;
revoke all on function public.review_integration_mcp_manifest(uuid,text,jsonb,text,jsonb) from public,anon,authenticated;
grant execute on function public.review_integration_mcp_manifest(uuid,text,jsonb,text,jsonb) to service_role;

create or replace function public.set_integration_mcp_user_grant(
 p_user_id uuid,p_connection_id uuid,p_manifest_id text,p_tool_name text,p_grant boolean,p_confirmed boolean
) returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare v_permission_id text; v_result jsonb;
begin
 if p_user_id is null or p_connection_id is null or p_manifest_id !~ '^[a-z][a-z0-9-]{1,48}$'
  or p_tool_name !~ '^[a-z][a-z0-9_-]{1,63}$' then raise exception 'invalid MCP grant identity'; end if;
 if p_grant and p_confirmed is not true then raise exception 'explicit user confirmation required'; end if;
 if not exists(select 1 from public.integration_connections c where c.id=p_connection_id and c.user_id=p_user_id
  and c.provider_id='custom-mcp' and (c.status='connected' or not p_grant)
  and (not p_grant or c.manifest_id=p_manifest_id)) then
  raise exception 'user-owned MCP connection required';
 end if;
 if p_grant and not exists(select 1 from public.integration_mcp_manifests m
  cross join lateral pg_catalog.jsonb_array_elements(m.approved_tools) a(value)
  where m.manifest_id=p_manifest_id and m.status='approved'
   and coalesce(a.value->>'name',a.value #>> '{}')=p_tool_name) then
  raise exception 'administrator-approved MCP tool required';
 end if;
 v_permission_id:='mcp:'||p_manifest_id||':'||p_tool_name;
 if p_grant then
  insert into public.integration_mcp_user_grants as saved_grant(
   user_id,connection_id,provider_id,manifest_id,tool_name,permission_id,status,granted_at,revoked_at,updated_at
  ) values(p_user_id,p_connection_id,'custom-mcp',p_manifest_id,p_tool_name,v_permission_id,'granted',pg_catalog.now(),null,pg_catalog.now())
  on conflict(user_id,connection_id,manifest_id,tool_name) do update set permission_id=excluded.permission_id,
   status='granted',granted_at=pg_catalog.now(),revoked_at=null,updated_at=pg_catalog.now()
  returning pg_catalog.to_jsonb(saved_grant) into v_result;
 else
  update public.integration_mcp_user_grants as saved_grant set status='revoked',revoked_at=pg_catalog.now(),updated_at=pg_catalog.now()
   where user_id=p_user_id and connection_id=p_connection_id and manifest_id=p_manifest_id
    and tool_name=p_tool_name and status='granted'
   returning pg_catalog.to_jsonb(saved_grant) into v_result;
  if v_result is null then raise exception 'active MCP grant not found'; end if;
 end if;
 insert into public.integration_audit_log(user_id,connection_id,provider_id,action,permission,outcome,safe_metadata)
 values(p_user_id,p_connection_id,'custom-mcp',case when p_grant then 'mcp.tool.grant' else 'mcp.tool.revoke' end,
  v_permission_id,'success',pg_catalog.jsonb_build_object('manifest_id',p_manifest_id,'tool_name',p_tool_name,
   'explicit_confirmation',p_grant and p_confirmed));
 return v_result;
end; $$;
revoke all on function public.set_integration_mcp_user_grant(uuid,uuid,text,text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.set_integration_mcp_user_grant(uuid,uuid,text,text,boolean,boolean) to service_role;
