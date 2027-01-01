create or replace function public.admin_dashboard_stats_service()
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
set row_security = off
as $function$
declare
  result jsonb;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'SERVICE_ROLE_REQUIRED' using errcode = '42501';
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
$function$;

revoke all on function public.admin_dashboard_stats_service() from public, anon, authenticated;
grant execute on function public.admin_dashboard_stats_service() to service_role;
