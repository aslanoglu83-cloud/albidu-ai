-- Keep the admin-only RPCs on an explicit trusted search path.
-- Their SECURITY DEFINER mode is retained because the admin panel reads data
-- protected by RLS; each function checks app_metadata.role before accessing it.
ALTER FUNCTION public.admin_dashboard_stats()
  SET search_path = pg_catalog, public, auth;
ALTER FUNCTION public.admin_get_conversation(uuid)
  SET search_path = pg_catalog, public, auth;
ALTER FUNCTION public.admin_list_conversations(integer, integer)
  SET search_path = pg_catalog, public, auth;
ALTER FUNCTION public.admin_list_users(integer, integer)
  SET search_path = pg_catalog, public, auth;
