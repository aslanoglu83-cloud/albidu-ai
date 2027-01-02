import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");

assert.match(worker, /String\(body\.action \|\| ""\)\.startsWith\("admin\."\)/);
assert.match(worker, /if \(!isAdmin\) return json\(\{ error: "Bu işlem yalnızca yönetici hesabına açıktır\."/);
assert.match(worker, /const serviceKey = env\.SUPABASE_SERVICE_ROLE_KEY/);\nassert.match(worker, /if \(!isAdmin && safeText\(body\.action, 60\) !== "image\.generate"\)/);
assert.doesNotMatch(worker, /adminLimiter\.limit\(\{ key: "admin-api:" \+ authenticatedUser\.id \}\)/);
assert.doesNotMatch(worker, /adminLimited\?\.success !== true/);
assert.match(worker, /ADMIN_SERVICE_UNAVAILABLE/);
assert.match(worker, /admin_user_id: authenticatedUser\.id/);
assert.match(worker, /view_conversation/);
assert.match(worker, /list_conversations/);
assert.match(worker, /admin\.dashboard/);
assert.match(worker, /admin\.users/);
assert.match(worker, /admin\.conversations/);
assert.match(worker, /admin\.conversation/);
assert.match(worker, /AbortSignal\.timeout\(15000\)/);
assert.match(html, /async function callAdminApi\(action, payload = \{\}\)/);\nassert.match(html, /email === "aslanoglu83@gmail\.com"/);
assert.match(html, /callAdminApi\("admin\.dashboard"\)/);
assert.match(html, /callAdminApi\("admin\.conversation"/);
assert.doesNotMatch(html, /supabaseClient\.rpc\("admin_(dashboard_stats|list_users|list_conversations|get_conversation)"/);
assert.doesNotMatch(html, /SUPABASE_SERVICE_ROLE_KEY/);

assert.ok(worker.includes('adminRpc("admin_dashboard_stats_service")'));
assert.ok(worker.includes('const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY'));
const migration = await readFile(new URL("../../supabase/migrations/20270106_admin_dashboard_service_rpc.sql", import.meta.url), "utf8");
assert.match(migration, /auth\.role\(\).*service_role/s);
assert.match(migration, /revoke all on function public\.admin_dashboard_stats_service\(\) from public, anon, authenticated/i);
assert.match(migration, /grant execute on function public\.admin_dashboard_stats_service\(\) to service_role/i);

console.log("Admin Worker API authorization, audit identity, service-only dashboard RPC, and safe fallback checks passed");
