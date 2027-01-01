revoke execute on function public.admin_dashboard_stats() from authenticated;
revoke execute on function public.admin_get_conversation(uuid) from authenticated;
revoke execute on function public.admin_list_conversations(integer, integer) from authenticated;
revoke execute on function public.admin_list_users(integer, integer) from authenticated;

grant execute on function public.admin_dashboard_stats() to service_role;
grant execute on function public.admin_get_conversation(uuid) to service_role;
grant execute on function public.admin_list_conversations(integer, integer) to service_role;
grant execute on function public.admin_list_users(integer, integer) to service_role;
