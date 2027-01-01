import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("../../supabase/migrations/20270103_atomic_prime_payment_activation.sql", import.meta.url),
  "utf8"
).toLowerCase();

assert.match(sql, /add column if not exists provider_token/);
assert.match(sql, /add column if not exists provider_payment_id/);
assert.match(sql, /create unique index if not exists payment_orders_provider_payment_uidx/);
assert.match(sql, /create or replace function public\.albidu_apply_verified_prime_payment/);
assert.match(sql, /security definer/);
assert.match(sql, /set search_path = pg_catalog, public, auth/);
assert.match(sql, /auth\.role\(\).*service_role/s);
assert.match(sql, /for update/);
assert.match(sql, /p_paid_amount_minor <> v_order\.amount_minor/);
assert.match(sql, /upper\(p_currency\) <> v_order\.currency/);
assert.match(sql, /lower\(p_provider_status\) <> 'success'/);
assert.match(sql, /p_fraud_status <> 1/);
assert.match(sql, /status = 'paid'/);
assert.match(sql, /raw_app_meta_data/);
assert.match(sql, /current_period_end/);
assert.match(sql, /revoke all on function public\.albidu_apply_verified_prime_payment[\s\S]*from public, anon, authenticated/);
assert.match(sql, /grant execute on function public\.albidu_apply_verified_prime_payment[\s\S]*to service_role/);

console.log("Atomic Prime payment activation migration checks passed.");
