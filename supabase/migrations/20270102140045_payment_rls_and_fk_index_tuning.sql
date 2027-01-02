-- Performance-only hardening for the existing Prime payment schema.
-- Applied to production project hkblgqjvrhiwhaszdgkl as migration 20270102140045.
-- Ownership predicates remain unchanged; auth.uid() is evaluated once per query.
drop policy if exists payment_customers_read_own on public.payment_customers;
create policy payment_customers_read_own on public.payment_customers
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists payment_orders_read_own on public.payment_orders;
create policy payment_orders_read_own on public.payment_orders
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists prime_subscriptions_read_own on public.prime_subscriptions;
create policy prime_subscriptions_read_own on public.prime_subscriptions
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Cover foreign-key columns reported as unindexed by Supabase Advisors.
create index if not exists admin_audit_logs_admin_user_id_idx
  on public.admin_audit_logs(admin_user_id);
create index if not exists integration_audit_log_connection_id_idx
  on public.integration_audit_log(connection_id);
create index if not exists integration_connections_manifest_id_idx
  on public.integration_connections(manifest_id);
create index if not exists integration_mcp_user_grants_connection_owner_idx
  on public.integration_mcp_user_grants(connection_id,user_id,provider_id);
create index if not exists integration_mcp_user_grants_manifest_id_idx
  on public.integration_mcp_user_grants(manifest_id);
create index if not exists messages_conversation_owner_fk_idx
  on public.messages(conversation_id,user_id);
create index if not exists payment_customers_user_id_idx
  on public.payment_customers(user_id);
create index if not exists payment_orders_plan_id_idx
  on public.payment_orders(plan_id);
create index if not exists prime_subscriptions_last_payment_order_id_idx
  on public.prime_subscriptions(last_payment_order_id);
create index if not exists prime_subscriptions_plan_id_idx
  on public.prime_subscriptions(plan_id);
