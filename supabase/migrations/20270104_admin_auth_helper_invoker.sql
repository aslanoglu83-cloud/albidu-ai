-- This helper reads only the request JWT claim and does not need elevated privileges.
-- Keep the four data-reading admin RPCs SECURITY DEFINER with explicit role checks;
-- make this predicate SECURITY INVOKER to avoid an unnecessary privilege boundary.
ALTER FUNCTION public.albidu_is_admin() SECURITY INVOKER;
