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

console.log("Prime payment schema security regression: all checks passed.");
