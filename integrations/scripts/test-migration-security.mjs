import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync("supabase/migrations/20261228_integration_platform.sql", "utf8");

function mustMatch(pattern, message) {
  assert.match(sql, pattern, message);
}

mustMatch(/alter table public\.integration_connections enable row level security/i, "Connection RLS must be enabled.");
mustMatch(/grant select on public\.integration_connections to authenticated/i, "Authenticated users may only read their own connection metadata.");
mustMatch(/revoke all on public\.integration_credentials from public,anon,authenticated/i, "Credentials must not be accessible to client roles.");
mustMatch(/revoke all on public\.integration_oauth_transactions from public,anon,authenticated/i, "OAuth transactions must not be accessible to client roles.");
mustMatch(/create or replace function public\.consume_integration_oauth_transaction/i, "One-time OAuth consume RPC is required.");
mustMatch(/grant execute on function public\.consume_integration_oauth_transaction\(text\) to service_role/i, "Only service_role may consume OAuth state.");
mustMatch(/create table if not exists public\.integration_refresh_locks/i, "Refresh lock table is required.");
mustMatch(/alter table public\.integration_refresh_locks enable row level security/i, "Refresh lock RLS must be enabled.");
mustMatch(/revoke all on public\.integration_refresh_locks from public,anon,authenticated/i, "Refresh locks must be private.");
mustMatch(/create or replace function public\.acquire_integration_refresh_lock/i, "Atomic refresh lock acquisition is required.");
mustMatch(/grant execute on function public\.acquire_integration_refresh_lock\(uuid,uuid,integer\) to service_role/i, "Only service_role may acquire refresh locks.");
mustMatch(/create or replace function public\.release_integration_refresh_lock/i, "Refresh lock release RPC is required.");
mustMatch(/grant execute on function public\.release_integration_refresh_lock\(uuid,uuid\) to service_role/i, "Only service_role may release refresh locks.");
assert.doesNotMatch(sql, /grant\s+(?:all|insert|update|delete)\s+on\s+public\.integration_credentials\s+to\s+(?:anon|authenticated)/i, "Credential writes must never be granted to client roles.");


mustMatch(/create policy integration_connections_select_own on public\.integration_connections for select to authenticated using\(user_id=auth\.uid\(\)\)/i, "Connection metadata must be row-scoped to the authenticated user.");
mustMatch(/revoke all on public\.integration_connections from public,anon,authenticated/i, "Client connection mutations must be explicitly revoked.");
mustMatch(/revoke all on public\.integration_audit_log from public,anon,authenticated/i, "Clients must not forge or alter audit events.");
console.log("Integration migration security checks passed.");

mustMatch(/create or replace function public\.create_integration_oauth_transaction/i, "Atomic OAuth transaction creation and quota RPC is required.");
mustMatch(/create or replace function public\.create_integration_oauth_transaction[\s\S]*?set search_path = pg_catalog\s+as \$\$/i, "OAuth quota RPC must use a valid PostgreSQL dollar-quoted function body.");
assert.doesNotMatch(sql, /set search_path = pg_catalog\s+as \$(?!\$)/i, "SECURITY DEFINER functions must not use malformed single-dollar delimiters.");
mustMatch(/pg_advisory_xact_lock\(hashtextextended\(p_user_id::text,0\)\)/i, "OAuth quota must serialize concurrent starts per user.");
mustMatch(/recent_count >= 10/i, "OAuth start quota must be enforced in the database transaction.");
mustMatch(/grant execute on function public\.create_integration_oauth_transaction\(uuid,uuid,text,text,bytea,bytea,text,text,timestamptz\) to service_role/i, "Only service_role may create OAuth transactions.");

assert.equal((sql.match(/security definer[\s\S]{0,80}set search_path = pg_catalog/gi) || []).length, 4, "Every SECURITY DEFINER RPC must pin search_path to pg_catalog.");
assert.doesNotMatch(sql, /security definer[\s\S]{0,80}set search_path = public/i, "SECURITY DEFINER RPCs must not resolve objects from a mutable public search_path.");
