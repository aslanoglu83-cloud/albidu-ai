import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("../../supabase/migrations/20270102_payment_foundation.sql", import.meta.url),
  "utf8"
).toLowerCase();

for (const table of [
  "payment_plan_catalog",
  "payment_customers",
  "payment_orders",
  "prime_subscriptions",
  "payment_webhook_events"
]) {
  assert.match(sql, new RegExp("create table if not exists public\\." + table + "\\b"));
  assert.match(sql, new RegExp("alter table public\\." + table + " enable row level security"));
  assert.match(sql, new RegExp("grant all on public\\." + table + " to service_role"));
}

assert.match(sql, /unique\s*\(provider,provider_event_id\)/,
  "Webhook provider event IDs must be unique for idempotency.");
assert.match(sql, /unique\s*\(user_id,idempotency_key\)/,
  "Checkout creation must support per-user idempotency.");
assert.match(sql, /check\s*\(currency = 'try'\)/,
  "Payment currency must be explicitly restricted to TRY.");
assert.match(sql, /check\s*\(status in \('received','processing','applied','ignored','failed'\)\)/,
  "Webhook processing state must be constrained.");
assert.match(sql, /create policy payment_orders_read_own[\s\S]*?using \(user_id = auth\.uid\(\)\)/,
  "Users may read only their own orders.");
assert.match(sql, /create policy prime_subscriptions_read_own[\s\S]*?using \(user_id = auth\.uid\(\)\)/,
  "Users may read only their own subscriptions.");
assert.doesNotMatch(sql, /grant\s+(insert|update|delete|all)[^;]*\bto\s+(anon|authenticated)/,
  "Browser roles must not receive payment write privileges.");
assert.doesNotMatch(sql, /^\\s*(?:card_number|cvv|raw_payload|webhook_body)\\s+/m,
  "Card data and raw webhook bodies must not be stored.");


const tuning = readFileSync(
  new URL("../../supabase/migrations/20270102140045_payment_rls_and_fk_index_tuning.sql", import.meta.url),
  "utf8"
).toLowerCase();

for (const policy of ["payment_customers_read_own","payment_orders_read_own","prime_subscriptions_read_own"]) {
  const start=tuning.indexOf("create policy "+policy);
  assert.notEqual(start,-1,policy+" must be recreated by the performance migration");
  const block=tuning.slice(start,tuning.indexOf(";",start)+1);
  assert.match(block,/using\s*\(\(select auth\.uid\(\)\)\s*=\s*user_id\)/,
    policy+" must evaluate auth.uid() once per query and preserve owner isolation");
}

for (const index of [
  "admin_audit_logs_admin_user_id_idx",
  "integration_audit_log_connection_id_idx",
  "integration_connections_manifest_id_idx",
  "integration_mcp_user_grants_connection_owner_idx",
  "integration_mcp_user_grants_manifest_id_idx",
  "messages_conversation_owner_fk_idx",
  "payment_customers_user_id_idx",
  "payment_orders_plan_id_idx",
  "prime_subscriptions_last_payment_order_id_idx",
  "prime_subscriptions_plan_id_idx"
]) {
  assert.match(tuning,new RegExp("create index if not exists "+index+"\\b"),
    index+" must cover its foreign-key lookup");
}

console.log("Prime payment schema security regression: all checks passed.");
